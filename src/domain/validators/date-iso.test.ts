import { describe, expect, it } from "vitest";
import { estDateIsoValide } from "./date-iso";

describe("estDateIsoValide", () => {
  it.each([
    ["date normale", "2027-01-05", true],
    ["29/02 bissextile", "2028-02-29", true],
    ["29/02 non bissextile", "2027-02-29", false],
    ["30/02", "2027-02-30", false],
    ["mois 13", "2027-13-01", false],
    ["jour sans zéro", "2027-1-5", false],
    ["format français", "05/01/2027", false],
    ["texte", "n'importe quoi", false],
    ["non-string", 20270105, false],
    ["undefined", undefined, false],
  ])("%s", (_cas, valeur, attendu) => {
    // Arrange : une valeur quelconque

    // Act
    const valide = estDateIsoValide(valeur);

    // Assert
    expect(valide).toBe(attendu);
  });
});
