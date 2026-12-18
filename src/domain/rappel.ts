import { dateParis, FENETRE_RAPPEL_MS, formatDateHeureParis, formatHeureParis } from "./dates";

export type EtatRappel = {
  type: "ENVOYE" | "ECHEC" | "PREVU" | "MANQUE";
  libelle: string;
};

type Entree = { debut: Date; rappelEnvoyeAt: Date | null; rappelEchecAt: Date | null; now: Date };

/** État du rappel Slack d'un essai planifié, pour l'affichage. */
export function etatRappel({ debut, rappelEnvoyeAt, rappelEchecAt, now }: Entree): EtatRappel {
  if (rappelEnvoyeAt) {
    const memeJour = dateParis(rappelEnvoyeAt) === dateParis(now);
    const libelle = memeJour ? `Envoyé à ${formatHeureParis(rappelEnvoyeAt)}` : `Envoyé le ${formatDateHeureParis(rappelEnvoyeAt)}`;
    return { type: "ENVOYE", libelle };
  }
  if (debut <= now) return { type: "MANQUE", libelle: "Non envoyé : l'essai a déjà commencé" };
  if (rappelEchecAt) return { type: "ECHEC", libelle: "Échec, nouvel essai au prochain passage" };
  const ouverture = new Date(debut.getTime() - FENETRE_RAPPEL_MS);
  if (ouverture <= now) return { type: "PREVU", libelle: "Prévu au prochain passage (toutes les 5 min)" };
  return { type: "PREVU", libelle: `Prévu vers ${formatHeureParis(ouverture)}` };
}
