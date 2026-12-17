export type ErrorCode =
  | "VALIDATION"
  | "ROLE_INTERDIT"
  | "TRANSITION_INVALIDE"
  | "DEJA_TRAITE"
  | "IA_INDISPONIBLE"
  | "QUOTA_IA"
  | "STORAGE"
  | "INATTENDU";

export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
