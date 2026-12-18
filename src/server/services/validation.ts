import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import { buildPayfitEmployee, type PayfitPayload } from "@/domain/payloads/payfit";
import { adminSchema } from "@/domain/schemas/admin";
import type { CandidatContact } from "@/domain/types/candidat";
import type { Role } from "@/domain/types/role";
import { avecTransaction } from "../db/transaction";
import * as debriefs from "../repositories/debriefs";
import * as infosAdmin from "../repositories/infos-admin";
import { transitionner } from "./transition";

/**
 * Clôture RH de la fiche, DEBRIEF_FAIT →
 *  - VALIDE_RH si le débrief est positif (infos administratives obligatoires, `saisieAdmin` brute) ;
 *  - REFUSE s'il est négatif (`saisieAdmin` ignorée, aucune fiche Payfit).
 * Réservé au rôle RH dans les deux cas, même si REFUSE est ouvert aux deux rôles ailleurs.
 */
export async function validerRH(role: Role, candidatId: string, saisieAdmin: unknown): Promise<void> {
  verifierRole("VALIDE_RH", role);
  await avecTransaction(async (tx) => {
    const debrief = await debriefs.obtenir(candidatId, tx);
    if (!debrief) throw new DomainError("TRANSITION_INVALIDE", "Aucun débrief enregistré");

    if (!debrief.decision) {
      await transitionner(tx, candidatId, "REFUSE", role, { motifRefus: `Débrief négatif : ${debrief.explication}` });
      return;
    }
    await transitionner(tx, candidatId, "VALIDE_RH", role);
    const admin = adminSchema(new Date()).parse(saisieAdmin);
    await infosAdmin.inserer({ candidatId, ...admin, salaireHoraire: String(admin.salaireHoraire) }, tx);
  });
}

/** Payload Payfit (NIR et IBAN masqués) d'une fiche validée ; null sans débrief positif ni infos admin. */
export async function obtenirPayfit(candidatId: string, candidat: CandidatContact): Promise<PayfitPayload | null> {
  const [debrief, admin] = await Promise.all([debriefs.obtenir(candidatId), infosAdmin.obtenir(candidatId)]);
  if (!debrief?.decision || !debrief.dateDebut || !admin) return null;
  return buildPayfitEmployee({
    ...candidat,
    debrief: {
      dateDebut: debrief.dateDebut,
      dateFin: debrief.dateFin ?? undefined,
      heuresSemaine: debrief.heuresSemaine ?? undefined,
    },
    admin: { ...admin, salaireHoraire: Number(admin.salaireHoraire) },
  });
}
