import { eq } from "drizzle-orm";
import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import { debriefSchema } from "@/domain/schemas/debrief";
import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { candidats, debriefs, essais } from "../db/schema";
import { transitionner } from "./transition";

export async function obtenirDebrief(candidatId: string) {
  const [d] = await db.select().from(debriefs).where(eq(debriefs.candidatId, candidatId));
  return d ?? null;
}

/**
 * ESSAI_PLANIFIE → DEBRIEF_FAIT. Prend la saisie brute : le schéma dépend du contrat et de la
 * date d'essai, lus ici en base et jamais fournis par le client. Une ZodError remonte telle quelle.
 */
export async function enregistrer(role: Role, candidatId: string, saisie: unknown): Promise<void> {
  verifierRole("DEBRIEF_FAIT", role);
  await db.transaction(async (tx) => {
    const [ctx] = await tx
      .select({ contrat: candidats.contrat, debutEssai: essais.debut })
      .from(candidats)
      .leftJoin(essais, eq(essais.candidatId, candidats.id))
      .where(eq(candidats.id, candidatId));
    if (!ctx) throw new DomainError("INTROUVABLE", "Candidat introuvable");
    if (!ctx.debutEssai) throw new DomainError("TRANSITION_INVALIDE", "Aucun essai planifié");

    await transitionner(tx, candidatId, "DEBRIEF_FAIT", role);
    const d = debriefSchema({ contrat: ctx.contrat, dateEssai: ctx.debutEssai }).parse(saisie);
    await tx.insert(debriefs).values({
      candidatId,
      decision: d.decision,
      explication: d.explication,
      dateDebut: d.dateDebut ?? null,
      dateFin: d.dateFin ?? null,
      heuresSemaine: d.heuresSemaine ?? null,
    });
  });
}
