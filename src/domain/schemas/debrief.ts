import { z } from "zod";
import { dateParis } from "../dates";
import type { Contrat } from "../types/contrat";
import { estDateIsoValide } from "../validators/date-iso";
import { texte } from "./candidat";

const dateIso = z.string("Date obligatoire").refine(estDateIsoValide, "Date invalide");
const absent = (message: string) => z.undefined(message).optional();
const NON_APPLICABLE_SI_NON = "Non applicable quand la décision est « non »";

/** Formulaires : « » et null valent « non renseigné ». */
const viderChampsVides = (v: unknown) =>
  v && typeof v === "object"
    ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === "" || x === null ? undefined : x]))
    : v;

const decisionNon = z.object({
  decision: z.literal(false),
  explication: texte(2000),
  dateDebut: absent(NON_APPLICABLE_SI_NON),
  dateFin: absent(NON_APPLICABLE_SI_NON),
  heuresSemaine: absent(NON_APPLICABLE_SI_NON),
});

const decisionOui = (contrat: Contrat, dateEssai: Date) =>
  z
    .object({
      decision: z.literal(true),
      explication: texte(2000),
      dateDebut: dateIso,
      dateFin: contrat === "cdi" ? absent("Pas de date de fin pour un CDI") : dateIso,
      heuresSemaine:
        contrat === "extra"
          ? z.number("Heures obligatoires").int("Entier requis").min(1, "Minimum 1").max(48, "Maximum 48")
          : absent("Heures non applicables à ce contrat"),
    })
    .superRefine((d, ctx) => {
      if (!estDateIsoValide(d.dateDebut)) return;
      if (d.dateDebut < dateParis(dateEssai)) {
        ctx.addIssue({ code: "custom", path: ["dateDebut"], message: "Le début doit suivre la date d'essai" });
      }
      if (estDateIsoValide(d.dateFin) && d.dateFin < d.dateDebut) {
        ctx.addIssue({ code: "custom", path: ["dateFin"], message: "La fin doit être ≥ au début" });
      }
    });

/**
 * Le contrat vient de la base, jamais du client : un `contrat` présent dans l'entrée est ignoré.
 * `dateEssai` : la date de début de contrat doit être ≥ au jour de l'essai (calendrier Paris).
 */
export const debriefSchema = ({ contrat, dateEssai }: { contrat: Contrat; dateEssai: Date }) =>
  z.preprocess(
    viderChampsVides,
    z.discriminatedUnion("decision", [decisionNon, decisionOui(contrat, dateEssai)], "Décision obligatoire"),
  );
export type Debrief = z.infer<ReturnType<typeof debriefSchema>>;
