import type { ZodType } from "zod";
import { DomainError, type ErrorCode } from "../errors";
import type { CandidatContact } from "../types/candidat";

export const IBAN_VALIDE = "FR1420041010050500013M02606";
export const NIR_VALIDE = "269054958815780";

/** Hiver, jour ouvré : 10h UTC. */
export const MAINTENANT = new Date("2027-01-01T10:00:00Z");

export const CANDIDAT_CONTACT: CandidatContact = {
  prenom: "Inès",
  nom: "Martin",
  email: "ines@example.com",
  telephone: "0601020304",
  intitule: "Commis de cuisine",
  restaurant: "FUGA Bastille",
  contrat: "cdd",
};

/** Premiers segments de chemin des erreurs de validation, triés et dédoublonnés ([] si valide). */
export function champsEnErreur(schema: ZodType, input: unknown): string[] {
  const r = schema.safeParse(input);
  if (r.success) return [];
  return [...new Set(r.error.issues.map((i) => String(i.path[0] ?? "_")))].sort();
}

/** Code de la DomainError levée par `fn`, ou null si rien n'est levé. */
export function codeErreur(fn: () => void): ErrorCode | null {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return null;
}
