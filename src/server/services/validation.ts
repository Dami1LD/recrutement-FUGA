import { eq } from "drizzle-orm";
import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import { buildPayfitEmployee } from "@/domain/payloads/payfit";
import { adminSchema } from "@/domain/schemas/admin";
import type { CandidatContact } from "@/domain/types/candidat";
import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { debriefs, infosAdmin } from "../db/schema";
import { transitionner } from "./transition";

/**
 * Clôture RH de la fiche, DEBRIEF_FAIT →
 *  - VALIDE_RH si le débrief est positif (infos administratives obligatoires, `saisieAdmin` brute) ;
 *  - REFUSE s'il est négatif (`saisieAdmin` ignorée, aucune fiche Payfit).
 * Réservé au rôle RH dans les deux cas, même si REFUSE est ouvert aux deux rôles ailleurs.
 */
export async function validerRH(role: Role, candidatId: string, saisieAdmin: unknown): Promise<void> {
  verifierRole("VALIDE_RH", role);
  await db.transaction(async (tx) => {
    const [debrief] = await tx.select().from(debriefs).where(eq(debriefs.candidatId, candidatId));
    if (!debrief) throw new DomainError("TRANSITION_INVALIDE", "Aucun débrief enregistré");

    if (!debrief.decision) {
      await transitionner(tx, candidatId, "REFUSE", role, { motifRefus: `Débrief négatif : ${debrief.explication}` });
      return;
    }
    await transitionner(tx, candidatId, "VALIDE_RH", role);
    const admin = adminSchema(new Date()).parse(saisieAdmin);
    await tx.insert(infosAdmin).values({ candidatId, ...admin, salaireHoraire: String(admin.salaireHoraire) });
  });
}

/** Payload Payfit (NIR et IBAN masqués) d'une fiche validée ; null sans débrief positif ni infos admin. */
export async function obtenirPayfit(candidatId: string, candidat: CandidatContact) {
  const [[debrief], [admin]] = await Promise.all([
    db.select().from(debriefs).where(eq(debriefs.candidatId, candidatId)),
    db.select().from(infosAdmin).where(eq(infosAdmin.candidatId, candidatId)),
  ]);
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
