import { DomainError } from "./errors";
import { formatHeureParis, versIsoParis } from "./dates";
import type { AdminInput, Contrat } from "./schemas";

type Candidat = {
  prenom: string;
  nom: string;
  intitule: string;
  restaurant: string;
  contrat: Contrat;
};

export function buildSkelloShift(c: Candidat & { debut: Date; fin: Date }) {
  return {
    skello_shift: {
      site: c.restaurant,
      employee_name: `${c.prenom} ${c.nom} (essai)`,
      position: c.intitule,
      starts_at: versIsoParis(c.debut),
      ends_at: versIsoParis(c.fin),
      note: `Essai candidat - ${c.contrat.toUpperCase()}`,
    },
  };
}

/** Slack interprète &, < et > : on les échappe pour éviter @channel et liens injectés. */
const echapperSlack = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildSlackMessage(c: Candidat & { debut: Date }): string {
  const [prenom, nom, intitule, restaurant] = [c.prenom, c.nom, c.intitule, c.restaurant].map(echapperSlack);
  return (
    `⏰ Essai dans 2h — ${prenom} ${nom} · ${intitule} ` +
    `(${c.contrat.toUpperCase()}) · ${restaurant} · arrivée ${formatHeureParis(c.debut)}`
  );
}

export const masquerNir = (nir: string): string => (nir ? "•••" : "");

export function masquerIban(iban: string): string {
  const s = iban.replace(/\s+/g, "");
  return s.length < 9 ? "•••" : `${s.slice(0, 4)} •••• ${s.slice(-4)}`;
}

export function buildPayfitEmployee(
  c: Candidat & {
    email: string;
    telephone: string;
    debrief: { decision: boolean; dateDebut?: string; dateFin?: string; heuresSemaine?: number };
    admin: AdminInput;
  },
) {
  const { debrief, admin } = c;
  if (!debrief.decision) {
    throw new DomainError("TRANSITION_INVALIDE", "Pas de fiche Payfit pour un débrief négatif");
  }
  if (!debrief.dateDebut) throw new DomainError("VALIDATION", "Date de début manquante");
  return {
    payfit_employee: {
      firstName: c.prenom,
      lastName: c.nom,
      birthDate: admin.dateNaissance,
      email: c.email,
      phone: c.telephone,
      address: admin.adresse,
      socialSecurityNumber: masquerNir(admin.nir),
      iban: masquerIban(admin.iban),
      jobTitle: c.intitule,
      contractType: c.contrat.toUpperCase(),
      startDate: debrief.dateDebut,
      ...(debrief.dateFin ? { endDate: debrief.dateFin } : {}),
      ...(debrief.heuresSemaine ? { weeklyHours: debrief.heuresSemaine } : {}),
      hourlyRate: admin.salaireHoraire,
      establishment: c.restaurant,
    },
  };
}
