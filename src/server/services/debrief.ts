import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import { debriefSchema } from "@/domain/schemas/debrief";
import type { Role } from "@/domain/types/role";
import { avecTransaction } from "../db/transaction";
import * as candidats from "../repositories/candidats";
import * as debriefs from "../repositories/debriefs";
import { transitionner } from "./transition";

export const obtenirDebrief = debriefs.obtenir;

/**
 * ESSAI_PLANIFIE → DEBRIEF_FAIT. Prend la saisie brute : le schéma dépend du contrat et de la
 * date d'essai, lus ici en base et jamais fournis par le client. Une ZodError remonte telle quelle.
 */
export async function enregistrer(role: Role, candidatId: string, saisie: unknown): Promise<void> {
  verifierRole("DEBRIEF_FAIT", role);
  await avecTransaction(async (tx) => {
    const ctx = await candidats.contexteDebrief(candidatId, tx);
    if (!ctx) throw new DomainError("INTROUVABLE", "Candidat introuvable");
    if (!ctx.debutEssai) throw new DomainError("TRANSITION_INVALIDE", "Aucun essai planifié");

    await transitionner(tx, candidatId, "DEBRIEF_FAIT", role);
    const d = debriefSchema({ contrat: ctx.contrat, dateEssai: ctx.debutEssai }).parse(saisie);
    await debriefs.inserer(
      {
        candidatId,
        decision: d.decision,
        explication: d.explication,
        dateDebut: d.dateDebut ?? null,
        dateFin: d.dateFin ?? null,
        heuresSemaine: d.heuresSemaine ?? null,
      },
      tx,
    );
  });
}
