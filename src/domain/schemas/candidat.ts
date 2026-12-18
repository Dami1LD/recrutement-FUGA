import { z } from "zod";
import { CONTRATS } from "../types/contrat";
import { POSTES } from "../types/poste";

export const texte = (max: number) => z.string().trim().min(1, "Obligatoire").max(max);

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
