import { describe, expect, it } from "vitest";
import { CV_TAILLE_MAX, validerCv } from "./cv";

const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-

describe("validerCv", () => {
  it.each([
    ["PDF valide", "application/pdf", 1000, pdf, null],
    ["exactement 2 Mo", "application/pdf", CV_TAILLE_MAX, pdf, null],
    ["2 Mo + 1 octet", "application/pdf", CV_TAILLE_MAX + 1, pdf, "2 Mo"],
    ["fichier vide", "application/pdf", 0, pdf, "vide"],
    ["mime non PDF", "image/png", 100, pdf, "PDF"],
    ["mime PDF mais octets %PDF absents", "application/pdf", 100, new Uint8Array([1, 2, 3, 4, 5]), "PDF"],
    ["octets trop courts", "application/pdf", 2, new Uint8Array([0x25, 0x50]), "PDF"],
  ])("%s", (_cas, mime, taille, octets, fragmentErreur) => {
    // Arrange : un fichier décrit par mime, taille et premiers octets

    // Act
    const erreur = validerCv({ mime, taille, octets });

    // Assert
    if (fragmentErreur === null) expect(erreur).toBeNull();
    else expect(erreur).toContain(fragmentErreur);
  });
});
