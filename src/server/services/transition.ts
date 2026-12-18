import { DomainError } from "@/domain/errors";
import { autoriserTransition } from "@/domain/permissions";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";
import type { Executeur, Tx } from "../db/transaction";
import * as candidats from "../repositories/candidats";

/** Statut courant d'une fiche, INTROUVABLE si elle n'existe pas. */
export async function statutDe(id: string, exec?: Executeur): Promise<Statut> {
  const statut = await candidats.statutDe(id, exec);
  if (!statut) throw new DomainError("INTROUVABLE", "Candidat introuvable");
  return statut;
}

/**
 * Fait passer la fiche à `vers` dans la transaction `tx` : graphe et rôle contrôlés, puis
 * UPDATE conditionnel sur le statut lu (0 ligne → un autre appel est passé entre-temps).
 * `extra` : colonnes de la fiche écrites dans le même UPDATE (motif de refus).
 * À appeler en premier dans la transaction : les erreurs de statut et de rôle passent avant les
 * effets ; si un effet échoue ensuite, la transaction annule aussi la transition.
 */
export async function transitionner(
  tx: Tx,
  id: string,
  vers: Statut,
  role: Role,
  extra: { motifRefus?: string } = {},
): Promise<void> {
  const de = await statutDe(id, tx);
  if (de === vers) throw new DomainError("DEJA_TRAITE", "Étape déjà enregistrée");
  autoriserTransition(de, vers, role);

  if (!(await candidats.changerStatut(id, de, vers, extra.motifRefus, tx))) {
    throw new DomainError("DEJA_TRAITE", "Étape déjà enregistrée");
  }
}
