import { NextResponse } from "next/server";
import { verifier } from "@/server/services/sante";

export const dynamic = "force-dynamic";

/** 200 si la base et le stockage répondent, 503 sinon. Surveillé par cron-job.org. */
export async function GET(): Promise<NextResponse> {
  const sante = await verifier();
  return NextResponse.json(sante, { status: sante.ok ? 200 : 503 });
}
