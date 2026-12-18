import { sql } from "drizzle-orm";
import { DomainError } from "@/domain/errors";
import { LIMITE_IA_PAR_JOUR, LIMITE_IA_PAR_MINUTE } from "@/domain/schemas/rapport";
import { db } from "../db/client";
import { appelsIa } from "../db/schema";

/** Clé de verrou transactionnel : sérialise les contrôles de limite entre requêtes simultanées. */
const VERROU_LIMITE_IA = 4217;

/**
 * Réserve un appel au LLM sous les plafonds globaux (par minute et par jour) ou lève QUOTA_IA.
 * Contrôle sous verrou : deux appels simultanés ne dépassent pas la limite. Un appel refusé n'est pas compté ;
 * un appel accepté qui échoue ensuite reste compté (il a sollicité l'API).
 */
export async function consommerAppelIa(): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${VERROU_LIMITE_IA})`);
    await tx.delete(appelsIa).where(sql`${appelsIa.createdAt} < now() - interval '1 day'`);
    const [{ minute, jour }] = await tx
      .select({
        minute: sql<number>`count(*) filter (where ${appelsIa.createdAt} > now() - interval '1 minute')::int`,
        jour: sql<number>`count(*)::int`,
      })
      .from(appelsIa);

    if (jour >= LIMITE_IA_PAR_JOUR) {
      throw new DomainError("QUOTA_IA", `Limite de ${LIMITE_IA_PAR_JOUR} générations par jour atteinte, remplissez à la main`);
    }
    if (minute >= LIMITE_IA_PAR_MINUTE) {
      throw new DomainError("QUOTA_IA", `Limite de ${LIMITE_IA_PAR_MINUTE} générations par minute atteinte, réessayez dans une minute`);
    }
    await tx.insert(appelsIa).values({});
  });
}
