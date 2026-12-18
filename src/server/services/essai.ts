import { eq } from "drizzle-orm";
import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import type { EssaiInput } from "@/domain/schemas/essai";
import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { essais } from "../db/schema";
import { statutDe } from "./transition";

export async function obtenirEssai(candidatId: string) {
  const [e] = await db.select().from(essais).where(eq(essais.candidatId, candidatId));
  return e ?? null;
}

/** Change les horaires de l'essai (statut inchangé) et remet le rappel Slack à NULL. */
export async function modifier(role: Role, candidatId: string, essai: EssaiInput): Promise<void> {
  verifierRole("ESSAI_PLANIFIE", role);
  await db.transaction(async (tx) => {
    const statut = await statutDe(tx, candidatId);
    if (statut !== "ESSAI_PLANIFIE") {
      throw new DomainError("TRANSITION_INVALIDE", "L'essai n'est modifiable que tant qu'il est planifié");
    }
    await tx.update(essais).set({ ...essai, rappelEnvoyeAt: null }).where(eq(essais.candidatId, candidatId));
  });
}
