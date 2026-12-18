import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { transitionner } from "./transition";

/** Refus depuis tout état non final (le graphe rejette VALIDE_RH et REFUSE), par RH ou Terrain. */
export async function refuser(role: Role, candidatId: string, motif: string): Promise<void> {
  await db.transaction((tx) => transitionner(tx, candidatId, "REFUSE", role, { motifRefus: motif }));
}
