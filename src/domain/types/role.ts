export const ROLES = ["RH", "TERRAIN"] as const;
export type Role = (typeof ROLES)[number];
