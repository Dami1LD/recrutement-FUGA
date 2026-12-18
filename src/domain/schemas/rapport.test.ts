import { describe, expect, it } from "vitest";
import { champsEnErreur } from "../__fixtures__";
import { rapportSchema } from "./rapport";

const point = { texte: "x", citation: "y" };
const rapport = {
  points_forts: [point],
  points_vigilance: [],
  experience: point,
  disponibilites: { texte: "non mentionné", citation: null },
};

describe("rapportSchema", () => {
  it("rapport valide", () => {
    // Arrange
    const input = rapport;

    // Act
    const champs = champsEnErreur(rapportSchema, input);

    // Assert
    expect(champs).toEqual([]);
  });

  it.each([
    ["texte blanc", { experience: { texte: " ", citation: null } }, "experience"],
    ["citation absente (undefined)", { experience: { texte: "x" } }, "experience"],
    ["11 points forts", { points_forts: Array(11).fill(point) }, "points_forts"],
  ])("%s", (_cas, surcharge, champEnErreur) => {
    // Arrange
    const input = { ...rapport, ...surcharge };

    // Act
    const champs = champsEnErreur(rapportSchema, input);

    // Assert
    expect(champs).toEqual([champEnErreur]);
  });

  it("champ manquant", () => {
    // Arrange
    const input = Object.fromEntries(Object.entries(rapport).filter(([k]) => k !== "disponibilites"));

    // Act
    const champs = champsEnErreur(rapportSchema, input);

    // Assert
    expect(champs).toEqual(["disponibilites"]);
  });
});
