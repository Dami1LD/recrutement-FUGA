import type { Contrat } from "./contrat";

/** Ce que les payloads Skello et Slack ont besoin de savoir d'un candidat. */
export type CandidatResume = {
  prenom: string;
  nom: string;
  intitule: string;
  restaurant: string;
  contrat: Contrat;
};

/** Résumé + coordonnées (payload Payfit). */
export type CandidatContact = CandidatResume & { email: string; telephone: string };
