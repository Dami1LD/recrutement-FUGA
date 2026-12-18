import { describe, expect, it } from "vitest";
import { IBAN_VALIDE, NIR_VALIDE } from "../__fixtures__";
import { masquerIban, masquerNir } from "./masques";

describe("masquerNir", () => {
  it.each([
    ["NIR complet", NIR_VALIDE, "•••"],
    ["vide", "", ""],
  ])("%s", (_cas, nir, attendu) => {
    // Arrange : un NIR

    // Act
    const masque = masquerNir(nir);

    // Assert
    expect(masque).toBe(attendu);
  });
});

describe("masquerIban", () => {
  it.each([
    ["4 premiers + 4 derniers", IBAN_VALIDE, "FR14 •••• 2606"],
    ["avec espaces", "FR14 2004 1010 0505 0001 3M02 606", "FR14 •••• 2606"],
    ["trop court : tout masqué", "FR1", "•••"],
  ])("%s", (_cas, iban, attendu) => {
    // Arrange : un IBAN

    // Act
    const masque = masquerIban(iban);

    // Assert
    expect(masque).toBe(attendu);
  });
});
