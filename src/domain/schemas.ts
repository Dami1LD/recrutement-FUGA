import { z } from "zod";
import { dateParis } from "./dates";

export const CONTRATS = ["cdi", "cdd", "extra"] as const;
export type Contrat = (typeof CONTRATS)[number];
export const POSTES = ["salle", "cuisine"] as const;

const texte = (max: number) => z.string().trim().min(1, "Obligatoire").max(max);

/* ---------- Dates « jour » (YYYY-MM-DD) ---------- */

export function estDateIsoValide(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const decalerAnnees = (iso: string, n: number) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;

/* ---------- Candidat & CV ---------- */

export const candidatSchema = z.object({
  prenom: texte(100),
  nom: texte(100),
  email: z.string().trim().pipe(z.email("E-mail invalide")),
  telephone: z
    .string()
    .transform((s) => s.replace(/[\s.\-]/g, "").replace(/^\+33/, "0"))
    .refine((s) => /^0[1-9]\d{8}$/.test(s), "Téléphone invalide"),
  restaurantId: z.uuid(),
  poste: z.enum(POSTES),
  intitule: texte(100),
  contrat: z.enum(CONTRATS),
  notes: z.string().max(2000).optional(),
});
export type CandidatInput = z.infer<typeof candidatSchema>;

export const CV_TAILLE_MAX = 2 * 1024 * 1024;

/** Message d'erreur pour le champ CV, ou null si valide. */
export function validerCv(f: { mime: string; taille: number; octets: Uint8Array }): string | null {
  if (f.taille <= 0) return "Le fichier est vide";
  if (f.taille > CV_TAILLE_MAX) return "Le CV dépasse 2 Mo";
  const magique = [0x25, 0x50, 0x44, 0x46]; // %PDF
  const estPdf = f.mime === "application/pdf" && magique.every((b, i) => f.octets[i] === b);
  return estPdf ? null : "Le CV doit être un fichier PDF";
}

/* ---------- Rapport d'entretien (partagé LLM / formulaire) ---------- */

const pointSchema = z.object({
  texte: texte(500),
  citation: z.string().max(1000).nullable(),
});

export const rapportSchema = z.object({
  points_forts: z.array(pointSchema).max(10),
  points_vigilance: z.array(pointSchema).max(10),
  experience: pointSchema,
  disponibilites: pointSchema,
});
export type Rapport = z.infer<typeof rapportSchema>;
export type RapportPoint = z.infer<typeof pointSchema>;

/* ---------- Essai ---------- */

export const essaiSchema = (now: Date) =>
  z
    .object({ debut: z.date(), fin: z.date() })
    .superRefine((e, ctx) => {
      if (e.debut.getTime() <= now.getTime()) {
        ctx.addIssue({ code: "custom", path: ["debut"], message: "L'essai doit être dans le futur" });
      }
      if (e.fin.getTime() <= e.debut.getTime()) {
        ctx.addIssue({ code: "custom", path: ["fin"], message: "La fin doit suivre le début" });
      }
    });

/* ---------- Débrief ---------- */

export type Debrief =
  | { decision: false; explication: string }
  | {
      decision: true;
      explication: string;
      dateDebut: string;
      dateFin?: string;
      heuresSemaine?: number;
    };

const vide = (v: unknown) => v === undefined || v === null || v === "";

const debriefBrut = z.object({
  decision: z.boolean("Décision obligatoire"),
  explication: texte(2000),
  dateDebut: z.unknown().optional(),
  dateFin: z.unknown().optional(),
  heuresSemaine: z.unknown().optional(),
});

/**
 * Le contrat vient de la base (jamais du client) : tout `contrat` présent dans l'entrée est ignoré.
 * `dateEssai` : début de l'essai (UTC) ; la date de début de contrat doit être ≥ au jour de l'essai (Paris).
 */
export const debriefSchema = ({ contrat, dateEssai }: { contrat: Contrat; dateEssai: Date }) =>
  debriefBrut.transform((v, ctx): Debrief => {
    const erreur = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const base = { explication: v.explication };

    if (!v.decision) {
      for (const c of ["dateDebut", "dateFin", "heuresSemaine"] as const) {
        if (!vide(v[c])) erreur(c, "Non applicable quand la décision est « non »");
      }
      return { decision: false, ...base };
    }

    const exigeFin = contrat !== "cdi";
    const exigeHeures = contrat === "extra";
    let dateDebut = "";
    let dateFin: string | undefined;
    let heuresSemaine: number | undefined;

    if (vide(v.dateDebut)) erreur("dateDebut", "Date de début obligatoire");
    else if (!estDateIsoValide(v.dateDebut)) erreur("dateDebut", "Date invalide");
    else if (v.dateDebut < dateParis(dateEssai)) erreur("dateDebut", "Le début doit suivre la date d'essai");
    else dateDebut = v.dateDebut;

    if (vide(v.dateFin)) {
      if (exigeFin) erreur("dateFin", "Date de fin obligatoire");
    } else if (!exigeFin) erreur("dateFin", "Pas de date de fin pour un CDI");
    else if (!estDateIsoValide(v.dateFin)) erreur("dateFin", "Date invalide");
    else if (dateDebut && v.dateFin < dateDebut) erreur("dateFin", "La fin doit être ≥ au début");
    else dateFin = v.dateFin;

    const heures = v.heuresSemaine;
    if (vide(heures)) {
      if (exigeHeures) erreur("heuresSemaine", "Heures par semaine obligatoires");
    } else if (!exigeHeures) erreur("heuresSemaine", "Heures non applicables à ce contrat");
    else if (typeof heures !== "number" || !Number.isInteger(heures) || heures < 1 || heures > 48) {
      erreur("heuresSemaine", "Entier entre 1 et 48");
    } else heuresSemaine = heures;

    return { decision: true, ...base, dateDebut, dateFin, heuresSemaine };
  });

/* ---------- Infos administratives ---------- */

export const IBAN_EXEMPLE_TEST = "FR1420041010050500013M02606";

const sansEspaces = (s: string) => s.replace(/\s+/g, "");

/** NIR : 13 chiffres + clé (97 − base mod 97). Corse (2A/2B) non gérée. */
export function nirValide(brut: string): boolean {
  const nir = sansEspaces(brut);
  if (!/^\d{15}$/.test(nir)) return false;
  const cle = 97 - (Number(nir.slice(0, 13)) % 97);
  return cle === Number(nir.slice(13));
}

/** IBAN : forme + modulo 97 = 1. */
export function ibanValide(brut: string): boolean {
  const iban = sansEspaces(brut).toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const numerique = [...(iban.slice(4) + iban.slice(0, 4))]
    .map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55)))
    .join("");
  return BigInt(numerique) % BigInt(97) === BigInt(1);
}

const AGE_MIN = 16;
const AGE_MAX = 100;

export const adminSchema = (now: Date) => {
  const aujourdhui = dateParis(now);
  return z.object({
    dateNaissance: z
      .string()
      .refine(estDateIsoValide, "Date invalide")
      .refine((d) => d <= decalerAnnees(aujourdhui, -AGE_MIN), `Âge minimum : ${AGE_MIN} ans`)
      .refine((d) => d >= decalerAnnees(aujourdhui, -AGE_MAX), "Date de naissance incohérente"),
    adresse: z.string().trim().min(5, "Adresse trop courte").max(300),
    nir: z.string().transform(sansEspaces).refine(nirValide, "NIR invalide (15 chiffres + clé)"),
    iban: z
      .string()
      .transform((s) => sansEspaces(s).toUpperCase())
      .refine(ibanValide, "IBAN invalide"),
    salaireHoraire: z
      .number("Salaire obligatoire")
      .gt(0, "Doit être > 0")
      .max(100, "Max 100 €/h")
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "2 décimales maximum"),
  });
};
export type AdminInput = z.infer<ReturnType<typeof adminSchema>>;
