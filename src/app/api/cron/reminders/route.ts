import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { envoyerDus } from "@/server/services/rappels";

function autorise(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const attendu = Buffer.from(`Bearer ${secret}`);
  const recu = Buffer.from(request.headers.get("authorization") ?? "");
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

/** Appelé toutes les 5 min par cron-job.org (Bearer CRON_SECRET). */
export async function GET(request: Request): Promise<NextResponse> {
  if (!autorise(request)) {
    return NextResponse.json({ ok: false, error: { code: "NON_AUTORISE", message: "Secret invalide" } }, { status: 401 });
  }
  return NextResponse.json(await envoyerDus());
}
