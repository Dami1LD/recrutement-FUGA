import { describe, expect, it } from "vitest";
import { AUDIO_TAILLE_MAX, ajouterTranscription, audioSchema, typeAudio } from "./audio";

const fichier = (taille: number, type: string) => new File([new Uint8Array(taille)], "a", { type });

describe("typeAudio", () => {
  it.each([
    ["audio/webm;codecs=opus", "audio/webm"],
    ["audio/mp4", "audio/mp4"],
    ["AUDIO/OGG", "audio/ogg"],
    ["audio/x-m4a", "audio/mp4"],
    ["audio/mp3", "audio/mpeg"],
  ])("normalise %s", (mime, attendu) => {
    // Act + Assert
    expect(typeAudio(mime)).toBe(attendu);
  });

  it.each([
    ["", "memo.m4a", "audio/mp4"],
    ["application/octet-stream", "Enregistrement.MP3", "audio/mpeg"],
  ])("mobile sans type fiable (%j, %s) : déduit de l'extension", (mime, nom, attendu) => {
    // Act + Assert
    expect(typeAudio(mime, nom)).toBe(attendu);
  });

  it("refuse un type non audio", () => {
    // Act + Assert
    expect(typeAudio("application/pdf")).toBeUndefined();
  });
});

describe("audioSchema", () => {
  it("accepte un fichier à la limite", () => {
    // Act + Assert
    expect(audioSchema.safeParse(fichier(AUDIO_TAILLE_MAX, "audio/webm;codecs=opus")).success).toBe(true);
  });

  it.each([
    ["vide", fichier(0, "audio/webm")],
    ["trop gros", fichier(AUDIO_TAILLE_MAX + 1, "audio/webm")],
    ["mauvais format", fichier(10, "application/pdf")],
    ["pas un fichier", "texte"],
  ])("refuse : %s", (_, valeur) => {
    // Act + Assert
    expect(audioSchema.safeParse(valeur).success).toBe(false);
  });
});

describe("ajouterTranscription", () => {
  it("remplit un champ vide", () => {
    // Act + Assert
    expect(ajouterTranscription("  ", " Candidat : bonjour ")).toBe("Candidat : bonjour");
  });

  it("ajoute à la suite, séparé par une ligne vide", () => {
    // Act + Assert
    expect(ajouterTranscription("Notes\n", "Recruteur : salut")).toBe("Notes\n\nRecruteur : salut");
  });
});
