import { and, eq, gt, isNull, type SQL } from "drizzle-orm";
import type { EssaiInput } from "@/domain/schemas/essai";
import type { CandidatResume } from "@/domain/types/candidat";
import { db } from "../db/client";
import type { Executeur } from "../db/transaction";
import { candidats, essais, restaurants } from "../db/schema";

export type Essai = typeof essais.$inferSelect;
/** Essai d'un candidat encore en ESSAI_PLANIFIE, avec de quoi composer le message Slack. */
export type EssaiPlanifie = CandidatResume & { candidatId: string; debut: Date };

const colonnesPlanifie = {
  candidatId: essais.candidatId,
  debut: essais.debut,
  prenom: candidats.prenom,
  nom: candidats.nom,
  intitule: candidats.intitule,
  contrat: candidats.contrat,
  restaurant: restaurants.nom,
};

/** Un refus ou une validation sort le candidat d'ESSAI_PLANIFIE : plus de rappel. */
function planifies(...conditions: SQL[]) {
  return db
    .select(colonnesPlanifie)
    .from(essais)
    .innerJoin(candidats, eq(essais.candidatId, candidats.id))
    .innerJoin(restaurants, eq(candidats.restaurantId, restaurants.id))
    .where(and(eq(candidats.statut, "ESSAI_PLANIFIE"), ...conditions));
}

export async function obtenir(candidatId: string): Promise<Essai | null> {
  const [e] = await db.select().from(essais).where(eq(essais.candidatId, candidatId));
  return e ?? null;
}

export async function inserer(candidatId: string, essai: EssaiInput, exec: Executeur): Promise<void> {
  await exec.insert(essais).values({ candidatId, ...essai });
}

/** Change les horaires et remet l'état du rappel à zéro (envoi et échec). */
export async function modifierHoraires(candidatId: string, essai: EssaiInput, exec: Executeur): Promise<void> {
  await exec.update(essais).set({ ...essai, rappelEnvoyeAt: null, rappelEchecAt: null }).where(eq(essais.candidatId, candidatId));
}

export async function obtenirPlanifie(candidatId: string): Promise<EssaiPlanifie | null> {
  const [e] = await planifies(eq(essais.candidatId, candidatId));
  return e ?? null;
}

/** Essais planifiés à venir dont le rappel n'est pas parti. */
export function listerARappeler(now: Date): Promise<EssaiPlanifie[]> {
  return planifies(isNull(essais.rappelEnvoyeAt), gt(essais.debut, now));
}

/** Réserve le rappel (UPDATE conditionnel) : false si un autre passage l'a déjà pris. */
export async function reserverRappel(candidatId: string, now: Date): Promise<boolean> {
  const reserves = await db
    .update(essais)
    .set({ rappelEnvoyeAt: now, rappelEchecAt: null })
    .where(and(eq(essais.candidatId, candidatId), isNull(essais.rappelEnvoyeAt)))
    .returning({ id: essais.candidatId });
  return reserves.length > 0;
}

export async function marquerRappelEnvoye(candidatId: string, now: Date): Promise<void> {
  await db.update(essais).set({ rappelEnvoyeAt: now, rappelEchecAt: null }).where(eq(essais.candidatId, candidatId));
}

/** Libère la réservation après un échec d'envoi : le prochain passage réessaie. */
export async function marquerRappelEchoue(candidatId: string, now: Date): Promise<void> {
  await db.update(essais).set({ rappelEnvoyeAt: null, rappelEchecAt: now }).where(eq(essais.candidatId, candidatId));
}
