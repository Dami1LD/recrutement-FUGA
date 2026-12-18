export type ErrorCode =
  | "VALIDATION"
  | "ROLE_INTERDIT"
  | "TRANSITION_INVALIDE"
  | "INTROUVABLE"
  | "DEJA_TRAITE"
  | "IA_INDISPONIBLE"
  | "QUOTA_IA"
  | "STORAGE"
  | "SLACK_INDISPONIBLE"
  | "INATTENDU";

export type ErreursChamps = Record<string, string>;

export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: ErreursChamps,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

/** Issues Zod → un message par champ (le premier), clé = premier segment du chemin (« _ » si vide). */
export function champsDepuisZod(issues: readonly { path: readonly PropertyKey[]; message: string }[]): ErreursChamps {
  const champs: ErreursChamps = {};
  for (const { path, message } of issues) {
    champs[String(path[0] ?? "_")] ??= message;
  }
  return champs;
}
