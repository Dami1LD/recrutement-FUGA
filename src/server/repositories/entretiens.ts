import { eq, lt, sql } from "drizzle-orm";
import type { Rapport } from "@/domain/schemas/rapport";
import { db } from "../db/client";
import type { Executeur } from "../db/transaction";
import { entretiens } from "../db/schema";

export type Entretien = { rapport: Rapport | null; generations: number };

export async function obtenir(candidatId: string): Promise<Entretien | null> {
  const [e] = await db
    .select({ rapport: entretiens.rapport, generations: entretiens.generations })
    .from(entretiens)
    .where(eq(entretiens.candidatId, candidatId));
  return e ?? null;
}

/** Mémorise la transcription et incrémente le compteur, sauf s'il a atteint `quota` (null). Renvoie le compteur après réservation. */
export async function reserverGeneration(candidatId: string, transcription: string, quota: number): Promise<number | null> {
  const [reservee] = await db
    .insert(entretiens)
    .values({ candidatId, transcription, generations: 1 })
    .onConflictDoUpdate({
      target: entretiens.candidatId,
      set: { transcription, generations: sql`${entretiens.generations} + 1` },
      setWhere: lt(entretiens.generations, quota),
    })
    .returning({ generations: entretiens.generations });
  return reservee?.generations ?? null;
}

export async function rendreGeneration(candidatId: string): Promise<void> {
  await db.update(entretiens).set({ generations: sql`${entretiens.generations} - 1` }).where(eq(entretiens.candidatId, candidatId));
}

export async function enregistrerRapportIa(candidatId: string, rapportIaBrut: Rapport): Promise<void> {
  await db.update(entretiens).set({ rapportIaBrut }).where(eq(entretiens.candidatId, candidatId));
}

/** Rapport corrigé par l'humain (le brut IA n'est jamais touché). */
export async function enregistrerRapport(candidatId: string, rapport: Rapport, exec: Executeur): Promise<void> {
  await exec
    .insert(entretiens)
    .values({ candidatId, rapport })
    .onConflictDoUpdate({ target: entretiens.candidatId, set: { rapport } });
}
