import { sql } from "drizzle-orm";
import type { Executeur } from "../db/transaction";
import { appelsIa } from "../db/schema";

/** Clé de verrou transactionnel : sérialise les contrôles de limite entre requêtes simultanées. */
const VERROU_LIMITE_IA = 4217;

/** Verrou valable jusqu'à la fin de la transaction. */
export async function verrouiller(exec: Executeur): Promise<void> {
  await exec.execute(sql`SELECT pg_advisory_xact_lock(${VERROU_LIMITE_IA})`);
}

/** Oublie les appels de plus d'un jour (hors de toute fenêtre de limite). */
export async function purgerAnciens(exec: Executeur): Promise<void> {
  await exec.delete(appelsIa).where(sql`${appelsIa.createdAt} < now() - interval '1 day'`);
}

export type CompteAppels = { minute: number; jour: number };

export async function compter(exec: Executeur): Promise<CompteAppels> {
  const [compte] = await exec
    .select({
      minute: sql<number>`count(*) filter (where ${appelsIa.createdAt} > now() - interval '1 minute')::int`,
      jour: sql<number>`count(*)::int`,
    })
    .from(appelsIa);
  return compte;
}

export async function enregistrer(exec: Executeur): Promise<void> {
  await exec.insert(appelsIa).values({});
}
