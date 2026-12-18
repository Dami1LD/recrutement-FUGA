export const POSTES = ["salle", "cuisine"] as const;
export type Poste = (typeof POSTES)[number];
