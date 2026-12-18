export const CV_TAILLE_MAX = 2 * 1024 * 1024;
const MAGIQUE_PDF = [0x25, 0x50, 0x44, 0x46]; // %PDF

/** Message d'erreur pour le champ CV, ou null si valide. */
export function validerCv(f: { mime: string; taille: number; octets: Uint8Array }): string | null {
  if (f.taille <= 0) return "Le fichier est vide";
  if (f.taille > CV_TAILLE_MAX) return "Le CV dépasse 2 Mo";
  const estPdf = f.mime === "application/pdf" && MAGIQUE_PDF.every((b, i) => f.octets[i] === b);
  return estPdf ? null : "Le CV doit être un fichier PDF";
}
