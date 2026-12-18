import { z } from "zod";
import { dateParis } from "../dates";
import { estDateIsoValide } from "../validators/date-iso";
import { ibanValide } from "../validators/iban";
import { nirValide } from "../validators/nir";

const AGE_MIN = 16;
const AGE_MAX = 100;

const sansEspaces = (s: string) => s.replace(/\s+/g, "");
const decalerAnnees = (iso: string, n: number) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;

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
