import { verifier, type AlerteCitation } from "@/domain/citations";
import { DomainError } from "@/domain/errors";
import { verifierRole } from "@/domain/permissions";
import { QUOTA_GENERATIONS, type Rapport } from "@/domain/schemas/rapport";
import type { EssaiInput } from "@/domain/schemas/essai";
import type { Role } from "@/domain/types/role";
import { avecTransaction } from "../db/transaction";
import * as llm from "../integrations/llm";
import * as entretiens from "../repositories/entretiens";
import * as essais from "../repositories/essais";
import { consommerAppelIa } from "./limite-ia";
import { statutDe, transitionner } from "./transition";

export async function obtenirRapport(candidatId: string): Promise<Rapport | null> {
  return (await entretiens.obtenir(candidatId))?.rapport ?? null;
}

/** Générations IA encore possibles pour ce candidat. */
export async function obtenirGenerationsRestantes(candidatId: string): Promise<number> {
  return QUOTA_GENERATIONS - ((await entretiens.obtenir(candidatId))?.generations ?? 0);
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

  const rapport = await consommerAppelIa()
    .then(() => llm.genererRapport(transcription))
    .catch(async (e: unknown) => {
      await entretiens.rendreGeneration(candidatId);
      throw e;
    });
  await entretiens.enregistrerRapportIa(candidatId, rapport);
  return { rapport, alertes: verifier(rapport, transcription), restantes: QUOTA_GENERATIONS - generations };
}

/**
 * Transcrit un enregistrement pour remplir le champ de transcription. Consomme un appel du plafond global,
 * pas le quota de générations du candidat. L'audio reste en mémoire : rien n'est stocké.
 */
export async function transcrire(role: Role, candidatId: string, audio: Uint8Array, typeMime: string): Promise<string> {
  verifierRole("ENTRETIEN_FAIT", role);
  if ((await statutDe(candidatId)) !== "APPEL_RH") {
    throw new DomainError("TRANSITION_INVALIDE", "La transcription n'est possible que tant que l'entretien n'est pas validé");
  }
  await consommerAppelIa();
  return llm.transcrireAudio(audio, typeMime);
}

/** Incrémente le compteur et mémorise la transcription ; renvoie le nombre de générations après réservation. */
async function reserverGeneration(candidatId: string, transcription: string): Promise<number> {
  if ((await statutDe(candidatId)) !== "APPEL_RH") {
    throw new DomainError("TRANSITION_INVALIDE", "Le rapport IA se génère tant que l'entretien n'est pas validé");
  }
  const generations = await entretiens.reserverGeneration(candidatId, transcription, QUOTA_GENERATIONS);
  if (generations === null) {
    throw new DomainError("QUOTA_IA", `${QUOTA_GENERATIONS} générations déjà utilisées pour ce candidat, remplissez à la main`);
  }
  return generations;
}

/**
 * Enregistre le rapport corrigé et planifie l'essai : APPEL_RH (ou ENTRETIEN_FAIT) → ESSAI_PLANIFIE
 * en une transaction. `rapport_ia_brut` n'est jamais modifié ici.
 */
export async function valider(role: Role, candidatId: string, rapport: Rapport, essai: EssaiInput): Promise<void> {
  await avecTransaction(async (tx) => {
    await transitionner(tx, candidatId, "ESSAI_PLANIFIE", role);
    await entretiens.enregistrerRapport(candidatId, rapport, tx);
    await essais.inserer(candidatId, essai, tx);
  });
}
