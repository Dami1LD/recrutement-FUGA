import { formatHeureParis } from "../dates";
import type { CandidatResume } from "../types/candidat";

/** Slack interprète &, < et > : on les échappe pour éviter @channel et liens injectés. */
const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildSlackMessage(c: CandidatResume & { debut: Date }): string {
  const [prenom, nom, intitule, restaurant] = [c.prenom, c.nom, c.intitule, c.restaurant].map(echapper);
  return (
    `⏰ Essai dans 2h — ${prenom} ${nom} · ${intitule} ` +
    `(${c.contrat.toUpperCase()}) · ${restaurant} · arrivée ${formatHeureParis(c.debut)}`
  );
}
