export const CONTRATS = ["cdi", "cdd", "extra"] as const;
export type Contrat = (typeof CONTRATS)[number];
