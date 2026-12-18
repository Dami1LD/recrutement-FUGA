import { DomainError } from "@/domain/errors";

const TIMEOUT_MS = 5_000;

/** Cause affichable : jamais le message brut de fetch, qui contient l'URL du webhook (un secret). */
function cause(e: unknown): string {
  if (e instanceof Error && e.name === "TimeoutError") return `délai de ${TIMEOUT_MS / 1000} s dépassé`;
  if (e instanceof TypeError) return "requête impossible : URL du webhook invalide ou réseau";
  return "erreur inattendue";
}

/** Poste un message sur le canal du webhook entrant. Lève SLACK_INDISPONIBLE (non configuré, timeout, réponse non 2xx). Sans retry : le cron repasse. */
export async function poster(texte: string): Promise<void> {
  const url = process.env.SLACK_WEBHOOK_URL?.trim();
  if (!url) throw new DomainError("SLACK_INDISPONIBLE", "Slack non configuré (SLACK_WEBHOOK_URL manquant)");

  let reponse: Response;
  try {
    reponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: texte }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new DomainError("SLACK_INDISPONIBLE", `Slack indisponible (${cause(e)})`);
  }
  if (!reponse.ok) throw new DomainError("SLACK_INDISPONIBLE", `Slack indisponible (HTTP ${reponse.status})`);
}
