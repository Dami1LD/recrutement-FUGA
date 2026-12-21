import { z } from "zod";

/** Durée max d'un enregistrement (secondes) ; alerte une minute avant. */
export const AUDIO_DUREE_MAX_S = 15 * 60;
export const AUDIO_ALERTE_S = AUDIO_DUREE_MAX_S - 60;

/** Débit demandé au navigateur : simple demande, la taille reste contrôlée. */
export const AUDIO_BITS_PAR_SECONDE = 24_000;

/** Plafond du corps d'une server action (4,5 Mo sur Vercel) moins la marge multipart. */
export const AUDIO_TAILLE_MAX = 3_800_000;

/** Formats produits par MediaRecorder (Chrome : webm/ogg, Safari : mp4). */
const TYPES_AUDIO = ["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/aac", "audio/flac"] as const;

/** Noms alternatifs courants des fichiers importés (mémos vocaux iPhone en .m4a, .mp3, .wav). */
const ALIAS: Record<string, (typeof TYPES_AUDIO)[number]> = {
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/mp3": "audio/mpeg",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
};

/** Extensions, pour les mobiles qui envoient un fichier sans type ou en `application/octet-stream`. */
const EXTENSIONS: Record<string, (typeof TYPES_AUDIO)[number]> = {
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  webm: "audio/webm",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  aac: "audio/aac",
  flac: "audio/flac",
};

/** `audio/webm;codecs=opus` → `audio/webm` ; à défaut, déduit de l'extension du nom ; undefined si non accepté. */
export function typeAudio(mime: string, nom = ""): (typeof TYPES_AUDIO)[number] | undefined {
  const base = mime.split(";")[0].trim().toLowerCase();
  const parType = ALIAS[base] ?? TYPES_AUDIO.find((t) => t === base);
  return parType ?? EXTENSIONS[nom.split(".").pop()?.toLowerCase() ?? ""];
}

/** Fichier audio reçu du navigateur (FormData) : non vide, taille et format contrôlés. */
export const audioSchema = z
  .instanceof(File, { error: "Audio manquant" })
  .refine((f) => f.size > 0, "Enregistrement vide")
  .refine((f) => f.size <= AUDIO_TAILLE_MAX, "Enregistrement trop volumineux")
  .refine((f) => typeAudio(f.type, f.name) !== undefined, "Format audio non pris en charge (m4a, mp3, wav, aac, ogg, webm, flac)");

/** Ajoute la transcription à la suite du champ, séparée par une ligne vide. */
export function ajouterTranscription(champ: string, texte: string): string {
  const existant = champ.trimEnd();
  return existant ? `${existant}\n\n${texte.trim()}` : texte.trim();
}
