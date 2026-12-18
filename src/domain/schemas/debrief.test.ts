import { describe, expect, it } from "vitest";
import { champsEnErreur } from "../__fixtures__";
import type { Contrat } from "../types/contrat";
import { debriefSchema } from "./debrief";

// Essai le 04/01/2027 à 18h Paris
const dateEssai = new Date("2027-01-04T17:00:00Z");
const schemaPour = (contrat: Contrat, essai = dateEssai) => debriefSchema({ contrat, dateEssai: essai });
const oui = { decision: true, explication: "Très bon essai" };

describe("debriefSchema : commun", () => {
  it.each([
    ["explication vide, oui", { ...oui, explication: "", dateDebut: "2027-01-05" }, ["explication"]],
    ["explication blanche, non", { decision: false, explication: "  " }, ["explication"]],
    ["décision absente", { explication: "x", dateDebut: "2027-01-05" }, ["decision"]],
    ["décision non booléenne", { decision: "oui", explication: "x" }, ["decision"]],
  ])("%s", (_cas, input, attendu) => {
    // Arrange
    const schema = schemaPour("cdi");

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual(attendu);
  });

  it("le contrat envoyé par le client est ignoré : celui de la base prime", () => {
    // Arrange : le client prétend « cdi » alors que la base dit « extra »
    const input = { ...oui, contrat: "cdi", dateDebut: "2027-01-05", dateFin: "2027-02-05" };

    // Act
    const champs = champsEnErreur(schemaPour("extra"), input);

    // Assert : les heures restent exigées
    expect(champs).toEqual(["heuresSemaine"]);
  });
});

describe("debriefSchema : décision non", () => {
  it.each([
    ["sans dates ni heures", {}],
    ["champs vides de formulaire ('' et null)", { dateDebut: "", dateFin: null, heuresSemaine: null }],
  ])("valide : %s", (_cas, extra) => {
    // Arrange
    const input = { decision: false, explication: "Non", ...extra };

    // Act
    const champs = champsEnErreur(schemaPour("extra"), input);

    // Assert
    expect(champs).toEqual([]);
  });

  it.each([
    ["dateDebut", "2027-01-05"],
    ["dateFin", "2027-02-05"],
    ["heuresSemaine", 10],
  ])("%s fourni : rejeté", (champ, valeur) => {
    // Arrange
    const input = { decision: false, explication: "Non", [champ]: valeur };

    // Act
    const champs = champsEnErreur(schemaPour("extra"), input);

    // Assert
    expect(champs).toEqual([champ]);
  });
});

describe("debriefSchema : CDI", () => {
  it.each([
    ["début seul", { dateDebut: "2027-01-05" }, []],
    ["début manquant", {}, ["dateDebut"]],
    ["fin fournie", { dateDebut: "2027-01-05", dateFin: "2027-02-01" }, ["dateFin"]],
    ["heures fournies", { dateDebut: "2027-01-05", heuresSemaine: 35 }, ["heuresSemaine"]],
  ])("%s", (_cas, extra, attendu) => {
    // Arrange
    const input = { ...oui, ...extra };

    // Act
    const champs = champsEnErreur(schemaPour("cdi"), input);

    // Assert
    expect(champs).toEqual(attendu);
  });
});

describe("debriefSchema : CDD", () => {
  it.each([
    ["début et fin", { dateDebut: "2027-01-05", dateFin: "2027-03-31" }, []],
    ["fin = début (≥)", { dateDebut: "2027-01-05", dateFin: "2027-01-05" }, []],
    ["fin manquante", { dateDebut: "2027-01-05" }, ["dateFin"]],
    ["fin avant début", { dateDebut: "2027-01-05", dateFin: "2027-01-04" }, ["dateFin"]],
    ["heures fournies", { dateDebut: "2027-01-05", dateFin: "2027-03-31", heuresSemaine: 35 }, ["heuresSemaine"]],
  ])("%s", (_cas, extra, attendu) => {
    // Arrange
    const input = { ...oui, ...extra };

    // Act
    const champs = champsEnErreur(schemaPour("cdd"), input);

    // Assert
    expect(champs).toEqual(attendu);
  });
});

describe("debriefSchema : extra", () => {
  const extra = { ...oui, dateDebut: "2027-01-05", dateFin: "2027-02-05" };

  it.each([
    [1, true],
    [12, true],
    [48, true],
    [0, false],
    [49, false],
    [-5, false],
    [12.5, false],
    [NaN, false],
    ["12", false], // coercition faite en amont, pas ici
    [undefined, false],
  ])("heures = %s → valide : %s", (heuresSemaine, valide) => {
    // Arrange
    const input = { ...extra, heuresSemaine };

    // Act
    const champs = champsEnErreur(schemaPour("extra"), input);

    // Assert
    expect(champs).toEqual(valide ? [] : ["heuresSemaine"]);
  });
});

describe("debriefSchema : début de contrat ≥ jour de l'essai (Paris)", () => {
  it.each([
    ["même jour que l'essai", "2027-01-04", []],
    ["veille de l'essai", "2027-01-03", ["dateDebut"]],
  ])("%s", (_cas, dateDebut, attendu) => {
    // Arrange
    const input = { ...oui, dateDebut };

    // Act
    const champs = champsEnErreur(schemaPour("cdi"), input);

    // Assert
    expect(champs).toEqual(attendu);
  });

  it.each([
    ["04", ["dateDebut"]],
    ["05", []],
  ])("essai à 23:30Z = 00:30 le 05 à Paris : début le %s", (jour, attendu) => {
    // Arrange
    const schema = schemaPour("cdi", new Date("2027-01-04T23:30:00Z"));
    const input = { ...oui, dateDebut: `2027-01-${jour}` };

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert : le 04 est avant l'essai à Paris
    expect(champs).toEqual(attendu);
  });

  it("essai déjà passé : le débrief reste possible", () => {
    // Arrange
    const schema = schemaPour("cdi", new Date("2020-01-01T10:00:00Z"));
    const input = { ...oui, dateDebut: "2027-01-05" };

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual([]);
  });
});

describe("debriefSchema : dates mal formées", () => {
  it.each(["2027-02-30", "05/01/2027", "2027-1-5", "n'importe quoi", "2027-02-29"])("%s", (dateDebut) => {
    // Arrange
    const input = { ...oui, dateDebut };

    // Act
    const champs = champsEnErreur(schemaPour("cdi"), input);

    // Assert
    expect(champs).toEqual(["dateDebut"]);
  });

  it("29/02 d'une année bissextile : valide", () => {
    // Arrange
    const input = { ...oui, dateDebut: "2028-02-29" };

    // Act
    const champs = champsEnErreur(schemaPour("cdi"), input);

    // Assert
    expect(champs).toEqual([]);
  });
});
