import { describe, expect, it } from "vitest";
import { champsEnErreur } from "../__fixtures__";
import { rapportSchema, transcriptionSchema } from "./rapport";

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

describe("transcriptionSchema", () => {
  it.each([
    ["199 caractères", "a".repeat(199), false],
    ["200 caractères", "a".repeat(200), true],
    ["15 000 caractères", "a".repeat(15_000), true],
    ["15 001 caractères", "a".repeat(15_001), false],
    ["200 caractères dont des espaces de bord", ` ${"a".repeat(199)} `, false],
  ])("%s", (_cas, entree, valide) => {
    // Arrange : une transcription brute

    // Act
    const { success } = transcriptionSchema.safeParse(entree);

    // Assert
    expect(success).toBe(valide);
  });
});
