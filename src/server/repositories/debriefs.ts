import { eq } from "drizzle-orm";
import { db } from "../db/client";
import type { Executeur } from "../db/transaction";
import { debriefs } from "../db/schema";

export type Debrief = typeof debriefs.$inferSelect;
export type NouveauDebrief = typeof debriefs.$inferInsert;

export async function obtenir(candidatId: string, exec: Executeur = db): Promise<Debrief | null> {
  const [d] = await exec.select().from(debriefs).where(eq(debriefs.candidatId, candidatId));
  return d ?? null;
}

export async function inserer(debrief: NouveauDebrief, exec: Executeur): Promise<void> {
  await exec.insert(debriefs).values(debrief);
}
