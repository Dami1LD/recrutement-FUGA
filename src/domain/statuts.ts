import { DomainError } from "./errors";
import { STATUTS_FINAUX, type Statut } from "./types/statut";

/** Graphe des transitions, sans notion de rôle (voir permissions.ts). */
const SUIVANTS: Record<Statut, readonly Statut[]> = {
  // APPEL_RH → ESSAI_PLANIFIE : validerEntretien enchaîne les deux dans une seule transaction.
  APPEL_RH: ["ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "REFUSE"],
  ENTRETIEN_FAIT: ["ESSAI_PLANIFIE", "REFUSE"],
  ESSAI_PLANIFIE: ["DEBRIEF_FAIT", "REFUSE"],
  DEBRIEF_FAIT: ["VALIDE_RH", "REFUSE"],
  VALIDE_RH: [],
  REFUSE: [],
};

export const estFinal = (s: Statut): boolean => (STATUTS_FINAUX as readonly Statut[]).includes(s);

export function verifierTransition(de: Statut, vers: Statut): void {
  if (!SUIVANTS[de].includes(vers)) {
    throw new DomainError("TRANSITION_INVALIDE", `Transition ${de} → ${vers} impossible`);
  }
}
