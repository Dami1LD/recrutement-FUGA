import type { AdminInput } from "../schemas/admin";
import type { CandidatContact } from "../types/candidat";
import { masquerIban, masquerNir } from "./masques";

/** Débrief positif : seule situation où une fiche Payfit existe. */
export type DebriefOui = { dateDebut: string; dateFin?: string; heuresSemaine?: number };

export function buildPayfitEmployee(c: CandidatContact & { debrief: DebriefOui; admin: AdminInput }) {
  const { debrief, admin } = c;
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

export type PayfitPayload = ReturnType<typeof buildPayfitEmployee>;
