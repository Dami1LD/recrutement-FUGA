import { describe, expect, it } from "vitest";
import { NIR_VALIDE } from "../__fixtures__";
import { nirValide } from "./nir";

describe("nirValide", () => {
  it.each([
    ["exemple officiel (clé 80)", NIR_VALIDE, true],
    ["espaces tolérés", "2 69 05 49 588 157 80", true],
    ["reste 0 → clé 97", "100000000004797", true],
    ["reste 0 → clé 00 refusée", "100000000004700", false],
    ["mauvaise clé", "269054958815781", false],
    ["14 chiffres", "26905495881578", false],
    ["16 chiffres", "2690549588157800", false],
    ["Corse 2A non gérée", "2A0549588157 80", false],
    ["lettres", "abcdefghijklmno", false],
    ["vide", "", false],
  ])("%s", (_cas, nir, attendu) => {
    // Arrange : un NIR brut

    // Act
    const valide = nirValide(nir);

    // Assert
    expect(valide).toBe(attendu);
  });
});
