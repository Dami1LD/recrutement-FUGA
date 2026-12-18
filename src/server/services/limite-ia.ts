import { DomainError } from "@/domain/errors";
import { LIMITE_IA_PAR_JOUR, LIMITE_IA_PAR_MINUTE } from "@/domain/schemas/rapport";
import { avecTransaction } from "../db/transaction";
import * as appelsIa from "../repositories/appels-ia";

/**
 * Réserve un appel au LLM sous les plafonds globaux (par minute et par jour) ou lève QUOTA_IA.
 * Contrôle sous verrou : deux appels simultanés ne dépassent pas la limite. Un appel refusé n'est pas compté ;
 * un appel accepté qui échoue ensuite reste compté (il a sollicité l'API).
 */
export async function consommerAppelIa(): Promise<void> {
  await avecTransaction(async (tx) => {
    await appelsIa.verrouiller(tx);
    await appelsIa.purgerAnciens(tx);
    const { minute, jour } = await appelsIa.compter(tx);

    if (jour >= LIMITE_IA_PAR_JOUR) {
      throw new DomainError("QUOTA_IA", `Limite de ${LIMITE_IA_PAR_JOUR} générations par jour atteinte, remplissez à la main`);
    }
    if (minute >= LIMITE_IA_PAR_MINUTE) {
      throw new DomainError("QUOTA_IA", `Limite de ${LIMITE_IA_PAR_MINUTE} générations par minute atteinte, réessayez dans une minute`);
    }
    await appelsIa.enregistrer(tx);
  });
}
