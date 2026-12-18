import { NextResponse } from "next/server";
import { log } from "@/server/log";
import { reinitialiser } from "@/server/services/demo";

/** Le seed téléverse les CV : plus long qu'une requête ordinaire. */
export const maxDuration = 60;

/** Réinitialisation de la démo (sans authentification, voir SPEC §6 ; confirmation côté interface). */
export async function POST(): Promise<NextResponse> {
  const debut = Date.now();
  try {
    await reinitialiser();
    log("reset", { ok: true, ms: Date.now() - debut });
    return NextResponse.json({ ok: true });
  } catch (e) {
    log("reset", { ok: false, ms: Date.now() - debut, erreur: String(e) });
    return NextResponse.json({ ok: false, error: { code: "INATTENDU", message: "Réinitialisation impossible" } }, { status: 500 });
  }
}
