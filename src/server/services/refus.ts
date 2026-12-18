import type { Role } from "@/domain/types/role";
import { avecTransaction } from "../db/transaction";
import { transitionner } from "./transition";

/** Refus depuis tout état non final (le graphe rejette VALIDE_RH et REFUSE), par RH ou Terrain. */
export function refuser(role: Role, candidatId: string, motif: string): Promise<void> {
  return avecTransaction((tx) => transitionner(tx, candidatId, "REFUSE", role, { motifRefus: motif }));
}
