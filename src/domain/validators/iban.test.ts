import { describe, expect, it } from "vitest";
import { IBAN_VALIDE } from "../__fixtures__";
import { ibanValide } from "./iban";

describe("ibanValide", () => {
  it.each([
    ["IBAN français", IBAN_VALIDE, true],
    ["espaces et minuscules tolérés", "fr14 2004 1010 0505 0001 3m02 606", true],
    ["autre pays (GB)", "GB82 WEST 1234 5698 7654 32", true],
    ["un chiffre modifié", "FR1420041010050500013M02607", false],
    ["clé modifiée", "FR1520041010050500013M02606", false],
    ["trop court", "FR14", false],
    ["trop long", `FR14${"2".repeat(40)}`, false],
    ["vide", "", false],
    ["tirets", "FR14-2004-1010-0505-0001-3M02-606", false],
    ["ne commence pas par 2 lettres", "1420041010050500013M02606FR", false],
  ])("%s", (_cas, iban, attendu) => {
    // Arrange : un IBAN brut

    // Act
    const valide = ibanValide(iban);

    // Assert
    expect(valide).toBe(attendu);
  });
});
