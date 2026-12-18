export const STATUTS = [
  "APPEL_RH",
  "ENTRETIEN_FAIT",
  "ESSAI_PLANIFIE",
  "DEBRIEF_FAIT",
  "VALIDE_RH",
  "REFUSE",
] as const;
export type Statut = (typeof STATUTS)[number];

export const STATUTS_FINAUX = ["VALIDE_RH", "REFUSE"] as const satisfies readonly Statut[];
