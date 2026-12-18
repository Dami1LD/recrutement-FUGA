import { describe, expect, it } from "vitest";
import { champsEnErreur } from "../__fixtures__";
import { candidatSchema } from "./candidat";

const fiche = {
  prenom: "Inès",
  nom: "Martin",
  email: "ines@example.com",
  telephone: "06 01 02 03 04",
  restaurantId: "5f1c7b3e-8f3a-4c57-9d0c-0b1a2c3d4e5f",
  poste: "cuisine",
  intitule: "Commis de cuisine",
  contrat: "cdd",
  notes: "",
};

describe("candidatSchema", () => {
  it("fiche valide", () => {
    // Arrange
    const input = fiche;

    // Act
    const champs = champsEnErreur(candidatSchema, input);

    // Assert
    expect(champs).toEqual([]);
  });

  it.each([
    ["espaces", "06 01 02 03 04"],
    ["points", "06.01.02.03.04"],
    ["+33", "+33 6 01 02 03 04"],
  ])("normalise le téléphone (%s)", (_cas, telephone) => {
    // Arrange
    const input = { ...fiche, telephone };

    // Act
    const resultat = candidatSchema.parse(input).telephone;

    // Assert
    expect(resultat).toBe("0601020304");
  });

  it("trim des noms", () => {
    // Arrange
    const input = { ...fiche, nom: "  Martin " };

    // Act
    const nom = candidatSchema.parse(input).nom;

    // Assert
    expect(nom).toBe("Martin");
  });

  it.each(["prenom", "nom", "intitule"])("%s blanc : erreur sur le champ", (champ) => {
    // Arrange
    const input = { ...fiche, [champ]: "   " };

    // Act
    const champs = champsEnErreur(candidatSchema, input);

    // Assert
    expect(champs).toEqual([champ]);
  });

  it.each([
    ["email", { email: "ines@" }],
    ["telephone", { telephone: "abc" }],
    ["telephone", { telephone: "0601" }],
    ["poste", { poste: "bar" }],
    ["contrat", { contrat: "stage" }],
    ["restaurantId", { restaurantId: "bastille" }],
    ["notes", { notes: "x".repeat(2001) }],
  ])("%s invalide", (champ, surcharge) => {
    // Arrange
    const input = { ...fiche, ...surcharge };

    // Act
    const champs = champsEnErreur(candidatSchema, input);

    // Assert
    expect(champs).toEqual([champ]);
  });

  it("notes facultatives", () => {
    // Arrange
    const input = { ...fiche, notes: undefined };

    // Act
    const champs = champsEnErreur(candidatSchema, input);

    // Assert
    expect(champs).toEqual([]);
  });
});
