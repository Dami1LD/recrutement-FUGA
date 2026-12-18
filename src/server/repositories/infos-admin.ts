import { eq } from "drizzle-orm";
import { db } from "../db/client";
import type { Executeur } from "../db/transaction";
import { infosAdmin } from "../db/schema";

export type InfosAdmin = typeof infosAdmin.$inferSelect;
export type NouvellesInfosAdmin = typeof infosAdmin.$inferInsert;

export async function obtenir(candidatId: string): Promise<InfosAdmin | null> {
  const [a] = await db.select().from(infosAdmin).where(eq(infosAdmin.candidatId, candidatId));
  return a ?? null;
}

export async function inserer(infos: NouvellesInfosAdmin, exec: Executeur): Promise<void> {
  await exec.insert(infosAdmin).values(infos);
}
