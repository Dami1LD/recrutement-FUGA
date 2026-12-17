import { DomainError } from "./errors";

export const STATUTS = [
  "APPEL_RH",
  "ENTRETIEN_FAIT",
  "ESSAI_PLANIFIE",
  "DEBRIEF_FAIT",
  "VALIDE_RH",
  "REFUSE",
] as const;
export type Statut = (typeof STATUTS)[number];
export type Role = "RH" | "TERRAIN";

export const STATUTS_FINAUX = ["VALIDE_RH", "REFUSE"] as const satisfies readonly Statut[];

export const estFinal = (s: Statut): boolean => (STATUTS_FINAUX as readonly Statut[]).includes(s);

const TOUS: readonly Role[] = ["RH", "TERRAIN"];

/** Transitions autorisées : « de → à » → rôles habilités. */
const TRANSITIONS: Partial<Record<Statut, Partial<Record<Statut, readonly Role[]>>>> = {
  APPEL_RH: { ENTRETIEN_FAIT: ["TERRAIN"], ESSAI_PLANIFIE: ["TERRAIN"], REFUSE: TOUS },
  ENTRETIEN_FAIT: { ESSAI_PLANIFIE: ["TERRAIN"], REFUSE: TOUS },
  ESSAI_PLANIFIE: { DEBRIEF_FAIT: ["TERRAIN"], REFUSE: TOUS },
  DEBRIEF_FAIT: { VALIDE_RH: ["RH"], REFUSE: TOUS },
};

/** Lève TRANSITION_INVALIDE (hors graphe) ou ROLE_INTERDIT (mauvais rôle). */
export function verifierTransition(de: Statut, vers: Statut, role: Role): void {
  const roles = TRANSITIONS[de]?.[vers];
  if (!roles) {
    throw new DomainError("TRANSITION_INVALIDE", `Transition ${de} → ${vers} impossible`);
  }
  if (!roles.includes(role)) {
    throw new DomainError("ROLE_INTERDIT", `Le rôle ${role} ne peut pas faire ${de} → ${vers}`);
  }
}
