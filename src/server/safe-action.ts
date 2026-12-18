import { ZodError } from "zod";
import { DomainError, champsDepuisZod, type ErreursChamps, type ErrorCode } from "@/domain/errors";
import { log } from "./log";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fields?: ErreursChamps } };

/** Traduit DomainError et ZodError en ActionResult ; toute autre erreur est loggée en entier. */
export async function safeAction<T>(evt: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  const debut = Date.now();
  try {
    const data = await fn();
    log(evt, { ok: true, ms: Date.now() - debut });
    return { ok: true, data };
  } catch (e) {
    if (e instanceof DomainError) {
      log(evt, { ok: false, code: e.code, ms: Date.now() - debut });
      return { ok: false, error: { code: e.code, message: e.message, fields: e.fields } };
    }
    if (e instanceof ZodError) {
      return { ok: false, error: { code: "VALIDATION", message: "Formulaire invalide", fields: champsDepuisZod(e.issues) } };
    }
    console.error(evt, e);
    return { ok: false, error: { code: "INATTENDU", message: "Erreur inattendue" } };
  }
}
