import { describe, expect, it } from "vitest";
import { codeErreur } from "./__fixtures__";
import { estFinal, verifierTransition } from "./statuts";
import { STATUTS_FINAUX, type Statut } from "./types/statut";

describe("verifierTransition", () => {
  const valides: [Statut, Statut][] = [
    ["APPEL_RH", "ENTRETIEN_FAIT"],
    ["ENTRETIEN_FAIT", "ESSAI_PLANIFIE"],
    ["APPEL_RH", "ESSAI_PLANIFIE"], // validerEntretien : atomique
    ["ESSAI_PLANIFIE", "DEBRIEF_FAIT"],
    ["DEBRIEF_FAIT", "VALIDE_RH"],
  ];
  it.each(valides)("%s → %s : possible", (de, vers) => {
    // Arrange : un couple de statuts du graphe

    // Act
    const code = codeErreur(() => verifierTransition(de, vers));

    // Assert
    expect(code).toBeNull();
  });

  const nonFinaux: Statut[] = ["APPEL_RH", "ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "DEBRIEF_FAIT"];
  it.each(nonFinaux)("%s → REFUSE : possible", (de) => {
    // Arrange : un statut non final

    // Act
    const code = codeErreur(() => verifierTransition(de, "REFUSE"));

    // Assert
    expect(code).toBeNull();
  });

  it.each(STATUTS_FINAUX)("rien ne sort de l'état final %s", (de) => {
    // Arrange : un statut final et toutes les destinations
    const destinations: Statut[] = ["APPEL_RH", "ESSAI_PLANIFIE", "VALIDE_RH", "REFUSE"];

    // Act
    const codes = destinations.map((vers) => codeErreur(() => verifierTransition(de, vers)));

    // Assert
    expect(codes).toEqual(Array(destinations.length).fill("TRANSITION_INVALIDE"));
  });

  const invalides: [Statut, Statut][] = [
    ["ESSAI_PLANIFIE", "APPEL_RH"],
    ["DEBRIEF_FAIT", "ESSAI_PLANIFIE"],
    ["APPEL_RH", "DEBRIEF_FAIT"],
    ["APPEL_RH", "VALIDE_RH"],
    ["ESSAI_PLANIFIE", "VALIDE_RH"],
    ["APPEL_RH", "APPEL_RH"],
  ];
  it.each(invalides)("%s → %s : retour arrière ou saut interdit", (de, vers) => {
    // Arrange : un couple hors graphe

    // Act
    const code = codeErreur(() => verifierTransition(de, vers));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
  });
});

describe("estFinal", () => {
  it.each([
    ["VALIDE_RH", true],
    ["REFUSE", true],
    ["DEBRIEF_FAIT", false],
    ["APPEL_RH", false],
  ] as const)("%s → %s", (statut, attendu) => {
    // Arrange : un statut

    // Act
    const final = estFinal(statut);

    // Assert
    expect(final).toBe(attendu);
  });
});
