import { describe, expect, it } from "vitest";
import { normaliser, verifier } from "./citations";
import { NON_MENTIONNE, type Rapport } from "./schemas/rapport";

const transcription =
  "RH : Parlez-moi de votre parcours.\nInès : J’ai fait deux ans en brigade à la brasserie Le Zinc.\n" +
  "RH : Disponibilités ?   Inès : Je suis disponible du mardi au dimanche, mais pas de voiture.";

const rapportValide = (surcharge: Partial<Rapport> = {}): Rapport => ({
  points_forts: [{ texte: "Brigade", citation: "j'ai fait deux ans en brigade" }],
  points_vigilance: [{ texte: "Mobilité", citation: "pas de voiture" }],
  experience: { texte: "2 ans", citation: "deux ans en brigade" },
  disponibilites: { texte: NON_MENTIONNE, citation: null },
  ...surcharge,
});

describe("normaliser", () => {
  it.each([
    ["casse, espaces multiples, retours ligne", "  Bonjour \n\t  LE   monde ", "bonjour le monde"],
    ["apostrophe typographique", "J’ai", "j'ai"],
    ["accents conservés", "Été", "été"],
    ["NFC : e + accent combinant", "e\u0301", "é"],
  ])("%s", (_cas, entree, attendu) => {
    // Arrange : une chaîne brute

    // Act
    const resultat = normaliser(entree);

    // Assert
    expect(resultat).toBe(attendu);
  });
});

describe("verifier", () => {
  it("rapport conforme : aucune alerte", () => {
    // Arrange
    const rapport = rapportValide();

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([]);
  });

  it("citation présente malgré casse, espaces et apostrophe typographique", () => {
    // Arrange
    const rapport = rapportValide({ points_forts: [{ texte: "x", citation: "J'AI  fait deux ans\nen brigade" }] });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([]);
  });

  it("citation reformulée : introuvable", () => {
    // Arrange
    const rapport = rapportValide({
      points_forts: [{ texte: "x", citation: "a passé deux années en équipe de cuisine" }],
    });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([{ chemin: "points_forts.0", code: "CITATION_INTROUVABLE" }]);
  });

  it("indique le chemin exact de chaque alerte", () => {
    // Arrange : une bonne et une fausse citation dans la même liste, plus une fausse expérience
    const rapport = rapportValide({
      points_forts: [
        { texte: "ok", citation: "deux ans en brigade" },
        { texte: "faux", citation: "il a dirigé un restaurant étoilé" },
      ],
      experience: { texte: "faux", citation: "ancien chef de cuisine" },
    });

    // Act
    const chemins = verifier(rapport, transcription).map((a) => a.chemin);

    // Assert
    expect(chemins).toEqual(["points_forts.1", "experience"]);
  });

  it.each([
    ["citation null", { texte: NON_MENTIONNE, citation: null }],
    ["casse et espaces différents", { texte: "  Non  Mentionné ", citation: null }],
    ["citation blanche", { texte: NON_MENTIONNE, citation: "   " }],
  ])("« non mentionné » accepté sans citation : %s", (_cas, disponibilites) => {
    // Arrange
    const rapport = rapportValide({ disponibilites });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([]);
  });

  it.each([
    ["citation null", null],
    ["citation blanche", "   "],
  ])("texte renseigné sans citation : manquante (%s)", (_cas, citation) => {
    // Arrange
    const rapport = rapportValide({ experience: { texte: "2 ans", citation } });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([{ chemin: "experience", code: "CITATION_MANQUANTE" }]);
  });

  it("citation de moins de 6 caractères : trop courte même si présente", () => {
    // Arrange
    const rapport = rapportValide({ experience: { texte: "2 ans", citation: "ans" } });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([{ chemin: "experience", code: "CITATION_TROP_COURTE" }]);
  });

  it("« non mentionné » avec une citation inventée : la citation est vérifiée", () => {
    // Arrange
    const rapport = rapportValide({
      disponibilites: { texte: NON_MENTIONNE, citation: "inventée de toutes pièces" },
    });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([{ chemin: "disponibilites", code: "CITATION_INTROUVABLE" }]);
  });

  it("listes vides : aucune alerte", () => {
    // Arrange
    const rapport = rapportValide({ points_forts: [], points_vigilance: [] });

    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([]);
  });
});
