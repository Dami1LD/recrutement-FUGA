import { describe, expect, it } from "vitest";
import { CANDIDAT_CONTACT } from "../__fixtures__";
import { buildSlackMessage } from "./slack";

const candidat = { ...CANDIDAT_CONTACT };

const now = new Date("2027-01-04T15:00:00Z");

describe("buildSlackMessage", () => {
  it("durée réelle restante (1h30) et heure d'arrivée Paris", () => {
    // Arrange
    const debut = new Date("2027-01-04T16:30:00Z"); // 17:30 Paris

    // Act
    const message = buildSlackMessage({ ...candidat, debut, now });

    // Assert
    expect(message).toBe(
      "⏰ Essai dans 1h30 — Inès Martin · Commis de cuisine (CDD) · FUGA Bastille · arrivée 17:30",
    );
  });

  it("pile 2h : « dans 2h »", () => {
    // Arrange
    const debut = new Date("2027-01-04T17:00:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, debut, now });

    // Assert
    expect(message).toContain("Essai dans 2h —");
  });

  it("moins d'une heure : minutes", () => {
    // Arrange
    const debut = new Date("2027-01-04T15:45:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, debut, now });

    // Assert
    expect(message).toContain("Essai dans 45 min —");
  });

  it("essai déjà commencé (bouton démo) : « en cours »", () => {
    // Arrange
    const debut = new Date("2027-01-04T14:00:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, debut, now });

    // Assert
    expect(message).toContain("Essai en cours —");
  });

  it("arrivée en heure d'été", () => {
    // Arrange
    const debut = new Date("2027-03-28T01:30:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, contrat: "cdi", debut, now: new Date("2027-03-27T23:30:00Z") });

    // Assert
    expect(message).toContain("Essai dans 2h —");
    expect(message).toContain("(CDI) · FUGA Bastille · arrivée 03:30");
  });

  it("échappe &, < et > (pas d'@channel injecté)", () => {
    // Arrange
    const debut = new Date("2027-01-04T17:00:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, prenom: "<!channel>", nom: "A&B", debut, now });

    // Assert
    expect(message).toContain("&lt;!channel&gt; A&amp;B");
    expect(message).not.toContain("<!channel>");
  });
});
