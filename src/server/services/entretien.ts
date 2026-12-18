import { eq } from "drizzle-orm";
import type { EssaiInput } from "@/domain/schemas/essai";
import type { Rapport } from "@/domain/schemas/rapport";
import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { entretiens, essais } from "../db/schema";
import { transitionner } from "./transition";

export async function obtenirRapport(candidatId: string): Promise<Rapport | null> {
  const [e] = await db.select({ rapport: entretiens.rapport }).from(entretiens).where(eq(entretiens.candidatId, candidatId));
  return e?.rapport ?? null;
}

/**
 * Enregistre le rapport corrigé et planifie l'essai : APPEL_RH (ou ENTRETIEN_FAIT) → ESSAI_PLANIFIE
 * en une transaction. `rapport_ia_brut` n'est jamais modifié ici.
 */
export async function valider(role: Role, candidatId: string, rapport: Rapport, essai: EssaiInput): Promise<void> {
  await db.transaction(async (tx) => {
    await transitionner(tx, candidatId, "ESSAI_PLANIFIE", role);
    await tx
      .insert(entretiens)
      .values({ candidatId, rapport })
      .onConflictDoUpdate({ target: entretiens.candidatId, set: { rapport } });
    await tx.insert(essais).values({ candidatId, ...essai });
  });
}
