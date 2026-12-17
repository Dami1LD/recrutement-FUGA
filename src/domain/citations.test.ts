import { describe, expect, it } from "vitest";
import { NON_MENTIONNE, normaliser, verifier } from "./citations";
import type { Rapport } from "./schemas";

const transcription =
  "RH : Parlez-moi de votre parcours.\nInès : J’ai fait deux ans en brigade à la brasserie Le Zinc.\n" +
  "RH : Disponibilités ?   Inès : Je suis disponible du mardi au dimanche, mais pas de voiture.";

const rapport = (over: Partial<Rapport> = {}): Rapport => ({
  points_forts: [{ texte: "Brigade", citation: "j'ai fait deux ans en brigade" }],
  points_vigilance: [{ texte: "Mobilité", citation: "pas de voiture" }],
  experience: { texte: "2 ans", citation: "deux ans en brigade" },
  disponibilites: { texte: NON_MENTIONNE, citation: null },
  ...over,
});

describe("normaliser", () => {
  it("casse, espaces multiples, retours ligne", () =>
    expect(normaliser("  Bonjour \n\t  LE   monde ")).toBe("bonjour le monde"));
  it("apostrophes typographiques", () => expect(normaliser("J’ai")).toBe("j'ai"));
  it("accents conservés (é ≠ e)", () => expect(normaliser("Été")).toBe("été"));
  it("NFC : e + accent combinant = é", () => expect(normaliser("e\u0301")).toBe("é"));
});

describe("verifier", () => {
  it("rapport conforme : aucune alerte", () => expect(verifier(rapport(), transcription)).toEqual([]));

  it("citation présente malgré casse, espaces et apostrophe typographique", () => {
    const r = rapport({
      points_forts: [{ texte: "x", citation: "J'AI  fait deux ans\nen brigade" }],
    });
    expect(verifier(r, transcription)).toEqual([]);
  });

  it("citation reformulée : introuvable", () => {
    const r = rapport({
      points_forts: [{ texte: "x", citation: "a passé deux années en équipe de cuisine" }],
    });
    expect(verifier(r, transcription)).toEqual([
      { chemin: "points_forts.0", code: "CITATION_INTROUVABLE" },
    ]);
  });

  it("indique le chemin exact de chaque alerte", () => {
    const r = rapport({
      points_forts: [
        { texte: "ok", citation: "deux ans en brigade" },
        { texte: "faux", citation: "il a dirigé un restaurant étoilé" },
      ],
      experience: { texte: "faux", citation: "ancien chef de cuisine" },
    });
    expect(verifier(r, transcription).map((a) => a.chemin)).toEqual(["points_forts.1", "experience"]);
  });

  it("« non mentionné » avec citation null : OK", () => {
    expect(verifier(rapport(), transcription)).toEqual([]);
  });

  it("« non mentionné » insensible à la casse et aux espaces", () => {
    const r = rapport({ disponibilites: { texte: "  Non  Mentionné ", citation: null } });
    expect(verifier(r, transcription)).toEqual([]);
  });

  it("texte renseigné mais citation null : manquante", () => {
    const r = rapport({ disponibilites: { texte: "Tous les soirs", citation: null } });
    expect(verifier(r, transcription)).toEqual([
      { chemin: "disponibilites", code: "CITATION_MANQUANTE" },
    ]);
  });

  it("citation vide ou blanche : manquante", () => {
    const r = rapport({ experience: { texte: "2 ans", citation: "   " } });
    expect(verifier(r, transcription)).toEqual([{ chemin: "experience", code: "CITATION_MANQUANTE" }]);
  });

  it("citation trop courte (< 6 car.) : rejetée même si présente", () => {
    const r = rapport({ experience: { texte: "2 ans", citation: "ans" } });
    expect(verifier(r, transcription)).toEqual([
      { chemin: "experience", code: "CITATION_TROP_COURTE" },
    ]);
  });

  it("citation d'une réponse « non mentionné » avec citation fournie : vérifiée aussi", () => {
    const r = rapport({ disponibilites: { texte: NON_MENTIONNE, citation: "inventée de toutes pièces" } });
    expect(verifier(r, transcription)).toEqual([
      { chemin: "disponibilites", code: "CITATION_INTROUVABLE" },
    ]);
  });

  it("listes vides : aucune alerte", () => {
    expect(verifier(rapport({ points_forts: [], points_vigilance: [] }), transcription)).toEqual([]);
  });
});
