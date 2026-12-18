import { rappelDu } from "@/domain/dates";
import { DomainError } from "@/domain/errors";
import { buildSlackMessage } from "@/domain/payloads/slack";
import * as slack from "../integrations/slack";
import { log } from "../log";
import * as essais from "../repositories/essais";

export type BilanRappels = { envoyes: number; echecs: number };

/** Poste le message ; en cas d'échec, horodate l'échec (libère la réservation) et relance l'erreur. */
async function poster(essai: essais.EssaiPlanifie, now: Date): Promise<void> {
  try {
    await slack.poster(buildSlackMessage({ ...essai, now }));
  } catch (e) {
    await essais.marquerRappelEchoue(essai.candidatId, now);
    throw e;
  }
}

/** Réserve le rappel (deux passages du cron ne l'envoient pas deux fois), puis poste. false si déjà réservé. */
async function reserverEtPoster(essai: essais.EssaiPlanifie, now: Date): Promise<boolean> {
  if (!(await essais.reserverRappel(essai.candidatId, now))) return false;
  await poster(essai, now);
  return true;
}

/** Envoie les rappels des essais qui commencent dans ≤ 2 h (appelé par le cron). Un échec n'arrête pas les suivants. */
export async function envoyerDus(now: Date = new Date()): Promise<BilanRappels> {
  const dus = (await essais.listerARappeler(now)).filter((essai) => rappelDu(essai.debut, now));
  const bilan: BilanRappels = { envoyes: 0, echecs: 0 };
  for (const essai of dus) {
    try {
      if (await reserverEtPoster(essai, now)) {
        bilan.envoyes++;
        log("rappel_envoye", { candidatId: essai.candidatId, ok: true });
      }
    } catch (e) {
      bilan.echecs++;
      log("rappel_echec", { candidatId: essai.candidatId, ok: false, erreur: String(e) });
    }
  }
  return bilan;
}

/** Bouton de démo : envoie sans condition de fenêtre ni de rappel déjà parti, puis horodate. */
export async function envoyer(candidatId: string, now: Date = new Date()): Promise<void> {
  const essai = await essais.obtenirPlanifie(candidatId);
  if (!essai) throw new DomainError("INTROUVABLE", "Aucun essai planifié pour ce candidat");
  await poster(essai, now);
  await essais.marquerRappelEnvoye(candidatId, now);
  log("rappel_envoye", { candidatId, ok: true, demo: true });
}
