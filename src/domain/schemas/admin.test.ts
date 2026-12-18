import { describe, expect, it } from "vitest";
import { IBAN_VALIDE, MAINTENANT, NIR_VALIDE, champsEnErreur } from "../__fixtures__";
import { adminSchema } from "./admin";

const schema = adminSchema(MAINTENANT); // 01/01/2027
const admin = {
  dateNaissance: "2001-04-12",
  adresse: "12 rue de la Roquette, 75011 Paris",
  nir: NIR_VALIDE,
  iban: IBAN_VALIDE,
  salaireHoraire: 12.5,
};

describe("adminSchema", () => {
  it("valide", () => {
    // Arrange
    const input = admin;

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual([]);
  });

  it("normalise NIR et IBAN (sans espaces, IBAN en majuscules)", () => {
    // Arrange
    const input = { ...admin, nir: "2 69 05 49 588 157 80", iban: "fr14 2004 1010 0505 0001 3m02 606" };

    // Act
    const resultat = schema.parse(input);

    // Assert
    expect([resultat.nir, resultat.iban]).toEqual([NIR_VALIDE, IBAN_VALIDE]);
  });

  it.each([
    ["nir", { nir: "269054958815781" }],
    ["iban", { iban: "FR1520041010050500013M02606" }],
    ["adresse", { adresse: "Rue" }],
  ])("%s invalide", (champ, surcharge) => {
    // Arrange
    const input = { ...admin, ...surcharge };

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual([champ]);
  });

  it("tout vide : tous les champs signalés", () => {
    // Arrange
    const input = {};

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual(["adresse", "dateNaissance", "iban", "nir", "salaireHoraire"]);
  });
});

describe("adminSchema : date de naissance (16 à 100 ans, référence 01/01/2027)", () => {
  it.each([
    ["adulte", "2001-04-12", true],
    ["16 ans pile", "2011-01-01", true],
    ["16 ans demain", "2011-01-02", false],
    ["moins de 16 ans", "2012-01-01", false],
    ["future", "2027-06-01", false],
    ["100 ans pile", "1927-01-01", true],
    ["plus de 100 ans", "1900-01-01", false],
    ["mois 13", "2001-13-01", false],
  ])("%s (%s)", (_cas, dateNaissance, valide) => {
    // Arrange
    const input = { ...admin, dateNaissance };

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual(valide ? [] : ["dateNaissance"]);
  });
});

describe("adminSchema : salaire horaire (> 0, ≤ 100, 2 décimales)", () => {
  it.each([
    [0.01, true],
    [12.5, true],
    [12.35, true],
    [100, true],
    [0, false],
    [-1, false],
    [100.01, false],
    [12.345, false],
    [NaN, false],
    [Infinity, false],
  ])("%s → valide : %s", (salaireHoraire, valide) => {
    // Arrange
    const input = { ...admin, salaireHoraire };

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual(valide ? [] : ["salaireHoraire"]);
  });
});
