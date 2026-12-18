import type { Contrat } from "@/domain/types/contrat";
import type { Poste } from "@/domain/types/poste";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";

export const STATUT_LABEL: Record<Statut, string> = {
  APPEL_RH: "Appel RH",
  ENTRETIEN_FAIT: "Entretien fait",
  ESSAI_PLANIFIE: "Essai planifié",
  DEBRIEF_FAIT: "Débrief fait",
  VALIDE_RH: "Validé RH",
  REFUSE: "Refusé",
};

export const STATUT_STYLE: Record<Statut, string> = {
  APPEL_RH: "bg-sky-100 text-sky-800",
  ENTRETIEN_FAIT: "bg-indigo-100 text-indigo-800",
  ESSAI_PLANIFIE: "bg-amber-100 text-amber-800",
  DEBRIEF_FAIT: "bg-violet-100 text-violet-800",
  VALIDE_RH: "bg-emerald-100 text-emerald-800",
  REFUSE: "bg-red-100 text-red-800",
};

export const CONTRAT_LABEL: Record<Contrat, string> = { cdi: "CDI", cdd: "CDD", extra: "Extra" };
export const POSTE_LABEL: Record<Poste, string> = { salle: "Salle", cuisine: "Cuisine" };
export const ROLE_LABEL: Record<Role, string> = { RH: "RH", TERRAIN: "Terrain" };

/** Prochaine action attendue pour chaque statut non final. */
export const PROCHAINE_ETAPE: Partial<Record<Statut, { role: Role; texte: string }>> = {
  APPEL_RH: { role: "TERRAIN", texte: "Rapport d'entretien et date d'essai" },
  ENTRETIEN_FAIT: { role: "TERRAIN", texte: "Date d'essai" },
  ESSAI_PLANIFIE: { role: "TERRAIN", texte: "Débrief de l'essai" },
  DEBRIEF_FAIT: { role: "RH", texte: "Validation et informations administratives" },
};
