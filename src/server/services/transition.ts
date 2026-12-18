import { and, eq } from "drizzle-orm";
import { DomainError } from "@/domain/errors";
import { autoriserTransition } from "@/domain/permissions";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";
import type { db } from "../db/client";
import { candidats } from "../db/schema";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Statut courant d'une fiche, INTROUVABLE si elle n'existe pas. */
export async function statutDe(tx: Pick<Tx, "select">, id: string): Promise<Statut> {
  const [c] = await tx.select({ statut: candidats.statut }).from(candidats).where(eq(candidats.id, id));
  if (!c) throw new DomainError("INTROUVABLE", "Candidat introuvable");
  return c.statut;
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
  const de = await statutDe(tx, id);
  if (de === vers) throw new DomainError("DEJA_TRAITE", "Étape déjà enregistrée");
  autoriserTransition(de, vers, role);

  const modifiees = await tx
    .update(candidats)
    .set({ ...extra, statut: vers, updatedAt: new Date() })
    .where(and(eq(candidats.id, id), eq(candidats.statut, de)))
    .returning({ id: candidats.id });
  if (modifiees.length === 0) throw new DomainError("DEJA_TRAITE", "Étape déjà enregistrée");
}
