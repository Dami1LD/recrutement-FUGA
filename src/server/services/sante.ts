import { ping as pingStorage } from "../integrations/storage";
import { pingBase } from "../repositories/sante";

const DELAI_MS = 8_000;

export type EtatDependance = { ok: boolean; ms: number; erreur?: string };
export type Sante = { ok: boolean; region: string | null; db: EtatDependance; storage: EtatDependance };

/** Chronomètre une dépendance ; un blocage devient un échec au bout de `DELAI_MS` au lieu de bloquer la fonction. */
async function sonder(ping: () => Promise<void>): Promise<EtatDependance> {
  const debut = Date.now();
  let minuteur: NodeJS.Timeout | undefined;
  const delai = new Promise<never>((_, rejeter) => {
    minuteur = setTimeout(() => rejeter(new Error(`pas de réponse après ${DELAI_MS / 1000} s`)), DELAI_MS);
  });
  try {
    await Promise.race([ping(), delai]);
    return { ok: true, ms: Date.now() - debut };
  } catch (e) {
    return { ok: false, ms: Date.now() - debut, erreur: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(minuteur);
  }
}

/** État de la base et du stockage, avec la région d'exécution de la fonction (diagnostic de latence). */
export async function verifier(): Promise<Sante> {
  const [db, storage] = await Promise.all([sonder(pingBase), sonder(pingStorage)]);
  return { ok: db.ok && storage.ok, region: process.env.VERCEL_REGION ?? null, db, storage };
}
