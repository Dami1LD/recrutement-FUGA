import { DomainError } from "./errors";
import { verifierTransition } from "./statuts";
import type { Role } from "./types/role";
import type { Statut } from "./types/statut";

/** Qui peut faire entrer une fiche dans un statut. Le rôle dépend de la destination seule. */
const ROLES_PAR_DESTINATION: Record<Statut, readonly Role[]> = {
  APPEL_RH: ["RH"],
  ENTRETIEN_FAIT: ["TERRAIN"],
  ESSAI_PLANIFIE: ["TERRAIN"],
  DEBRIEF_FAIT: ["TERRAIN"],
  VALIDE_RH: ["RH"],
  REFUSE: ["RH", "TERRAIN"],
};

/** Lève ROLE_INTERDIT si le rôle ne peut pas faire entrer une fiche dans ce statut. */
export function verifierRole(vers: Statut, role: Role): void {
  if (!ROLES_PAR_DESTINATION[vers].includes(role)) {
    throw new DomainError("ROLE_INTERDIT", `Le rôle ${role} ne peut pas passer une fiche en ${vers}`);
  }
}

/** Lève TRANSITION_INVALIDE (hors graphe) puis ROLE_INTERDIT (mauvais rôle). */
export function autoriserTransition(de: Statut, vers: Statut, role: Role): void {
  verifierTransition(de, vers);
  verifierRole(vers, role);
}
