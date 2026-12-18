import type { Rapport, RapportPoint } from "./schemas/rapport";

export const NON_MENTIONNE = "non mentionné";
export const CITATION_MIN = 6;

export type AlerteCitation = {
  chemin: string;
  code: "CITATION_INTROUVABLE" | "CITATION_MANQUANTE" | "CITATION_TROP_COURTE";
};

/** NFC, minuscules, apostrophes unifiées, espaces et retours ligne réduits à un espace. */
export const normaliser = (s: string): string =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

function alerte(p: RapportPoint, chemin: string, transcription: string): AlerteCitation | null {
  const citation = normaliser(p.citation ?? "");
  if (citation === "") {
    return normaliser(p.texte) === NON_MENTIONNE ? null : { chemin, code: "CITATION_MANQUANTE" };
  }
  if (citation.length < CITATION_MIN) return { chemin, code: "CITATION_TROP_COURTE" };
  return transcription.includes(citation) ? null : { chemin, code: "CITATION_INTROUVABLE" };
}

function indexer(cle: string, points: RapportPoint[]): [string, RapportPoint][] {
  return points.map((p, i) => [`${cle}.${i}`, p]);
}

/** Vérifie chaque citation du rapport dans la transcription (citation exacte après normalisation). */
export function verifier(rapport: Rapport, transcription: string): AlerteCitation[] {
  const t = normaliser(transcription);
  const points: [string, RapportPoint][] = [
    ...indexer("points_forts", rapport.points_forts),
    ...indexer("points_vigilance", rapport.points_vigilance),
    ["experience", rapport.experience],
    ["disponibilites", rapport.disponibilites],
  ];
  return points.flatMap(([chemin, p]) => alerte(p, chemin, t) ?? []);
}
