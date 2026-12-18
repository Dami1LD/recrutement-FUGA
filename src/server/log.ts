/** Log JSON sur une ligne (lu dans les logs Vercel). */
export function log(evt: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ evt, ...fields }));
}

/** Log la durée d'une étape (succès ou échec) puis renvoie son résultat ou relance son erreur. */
export async function mesurer<T>(evt: string, travail: Promise<T>): Promise<T> {
  const debut = Date.now();
  try {
    const resultat = await travail;
    log(evt, { ok: true, ms: Date.now() - debut });
    return resultat;
  } catch (e) {
    log(evt, { ok: false, ms: Date.now() - debut, erreur: String(e) });
    throw e;
  }
}
