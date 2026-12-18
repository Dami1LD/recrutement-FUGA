import { eq, lt, sql } from "drizzle-orm";
import { verifier, type AlerteCitation } from "@/domain/citations";
import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import { QUOTA_GENERATIONS, type Rapport } from "@/domain/schemas/rapport";
import type { EssaiInput } from "@/domain/schemas/essai";
import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { entretiens, essais } from "../db/schema";
import * as llm from "../integrations/llm";
import { consommerAppelIa } from "./limite-ia";
import { statutDe, transitionner } from "./transition";

export async function obtenirRapport(candidatId: string): Promise<Rapport | null> {
  const [e] = await db.select({ rapport: entretiens.rapport }).from(entretiens).where(eq(entretiens.candidatId, candidatId));
  return e?.rapport ?? null;
}

/** Générations IA encore possibles pour ce candidat. */
export async function obtenirGenerationsRestantes(candidatId: string): Promise<number> {
  const [e] = await db.select({ n: entretiens.generations }).from(entretiens).where(eq(entretiens.candidatId, candidatId));
  return QUOTA_GENERATIONS - (e?.n ?? 0);
}

export type RapportGenere = { rapport: Rapport; alertes: AlerteCitation[]; restantes: number };

/**
 * Génère un rapport IA depuis la transcription (statut inchangé). Le quota est réservé avant l'appel
 * (UPDATE conditionnel : deux clics ne passent pas la limite) et rendu si le rate limit ou l'IA échoue.
 * `rapport_ia_brut` reçoit la sortie du LLM telle quelle ; les alertes de citation ne sont pas stockées.
 */
export async function generer(role: Role, candidatId: string, transcription: string): Promise<RapportGenere> {
  verifierRole("ENTRETIEN_FAIT", role);
  const generations = await reserverGeneration(candidatId, transcription);
  const duCandidat = eq(entretiens.candidatId, candidatId);

  const rapport = await consommerAppelIa()
    .then(() => llm.genererRapport(transcription))
    .catch(async (e: unknown) => {
      await db.update(entretiens).set({ generations: sql`${entretiens.generations} - 1` }).where(duCandidat);
      throw e;
    });
  await db.update(entretiens).set({ rapportIaBrut: rapport }).where(duCandidat);
  return { rapport, alertes: verifier(rapport, transcription), restantes: QUOTA_GENERATIONS - generations };
}

/** Incrémente le compteur et mémorise la transcription ; renvoie le nombre de générations après réservation. */
async function reserverGeneration(candidatId: string, transcription: string): Promise<number> {
  const statut = await statutDe(db, candidatId);
  if (statut !== "APPEL_RH") {
    throw new DomainError("TRANSITION_INVALIDE", "Le rapport IA se génère tant que l'entretien n'est pas validé");
  }
  const [reservee] = await db
    .insert(entretiens)
    .values({ candidatId, transcription, generations: 1 })
    .onConflictDoUpdate({
      target: entretiens.candidatId,
      set: { transcription, generations: sql`${entretiens.generations} + 1` },
      setWhere: lt(entretiens.generations, QUOTA_GENERATIONS),
    })
    .returning({ generations: entretiens.generations });
  if (!reservee) throw new DomainError("QUOTA_IA", `${QUOTA_GENERATIONS} générations déjà utilisées pour ce candidat, remplissez à la main`);
  return reservee.generations;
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
