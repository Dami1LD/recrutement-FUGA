import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import type { EssaiInput } from "@/domain/schemas/essai";
import type { Role } from "@/domain/types/role";
import { avecTransaction } from "../db/transaction";
import * as essais from "../repositories/essais";
import { statutDe } from "./transition";

export const obtenirEssai = essais.obtenir;

/** Change les horaires de l'essai (statut inchangé) et remet le rappel Slack à zéro. */
export async function modifier(role: Role, candidatId: string, essai: EssaiInput): Promise<void> {
  verifierRole("ESSAI_PLANIFIE", role);
  await avecTransaction(async (tx) => {
    if ((await statutDe(candidatId, tx)) !== "ESSAI_PLANIFIE") {
      throw new DomainError("TRANSITION_INVALIDE", "L'essai n'est modifiable que tant qu'il est planifié");
    }
    await essais.modifierHoraires(candidatId, essai, tx);
  });
}
