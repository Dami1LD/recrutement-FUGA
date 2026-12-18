import { z } from "zod";
import { texte } from "./candidat";

/** Valeur d'un champ absent de la transcription. */
export const NON_MENTIONNE = "non mentionné";

const pointSchema = z.object({
  texte: texte(500),
  citation: z.string().max(1000).nullable(),
});

/** Schéma partagé entre la sortie du LLM et le formulaire de correction. */
export const rapportSchema = z.object({
  points_forts: z.array(pointSchema).max(10),
  points_vigilance: z.array(pointSchema).max(10),
  experience: pointSchema,
  disponibilites: pointSchema,
});
export type Rapport = z.infer<typeof rapportSchema>;
export type RapportPoint = z.infer<typeof pointSchema>;

/** Générations IA autorisées par candidat (protège le quota gratuit de l'API). */
export const QUOTA_GENERATIONS = 5;

/** Plafonds globaux d'appels au LLM (tous candidats confondus), pour ne pas épuiser l'offre gratuite. */
export const LIMITE_IA_PAR_MINUTE = 5;
export const LIMITE_IA_PAR_JOUR = 20;

export const TRANSCRIPTION_MIN = 200;
export const TRANSCRIPTION_MAX = 15_000;

export const transcriptionSchema = z
  .string()
  .trim()
  .min(TRANSCRIPTION_MIN, `Transcription trop courte (${TRANSCRIPTION_MIN} caractères minimum)`)
  .max(TRANSCRIPTION_MAX, `Transcription trop longue (${TRANSCRIPTION_MAX} caractères maximum)`);
