import { versIsoParis } from "../dates";
import type { CandidatResume } from "../types/candidat";

export function buildSkelloShift(c: CandidatResume & { debut: Date; fin: Date }) {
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
