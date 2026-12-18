import { DomainError } from "@/domain/errors";

const TIMEOUT_MS = 5_000;

/** Poste un message sur le canal du webhook entrant. Lève SLACK_INDISPONIBLE (non configuré, timeout, réponse non 2xx). Sans retry : le cron repasse. */
export async function poster(texte: string): Promise<void> {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) throw new DomainError("SLACK_INDISPONIBLE", "Slack non configuré (SLACK_WEBHOOK_URL manquant)");
  try {
    const reponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: texte }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  } catch (e) {
    const cause = e instanceof Error && e.name === "TimeoutError" ? `délai de ${TIMEOUT_MS / 1000} s dépassé` : String(e);
    throw new DomainError("SLACK_INDISPONIBLE", `Slack indisponible (${cause})`);
  }
}
