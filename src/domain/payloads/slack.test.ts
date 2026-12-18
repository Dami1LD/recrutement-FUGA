import { describe, expect, it } from "vitest";
import { CANDIDAT_CONTACT } from "../__fixtures__";
import { buildSlackMessage } from "./slack";

const candidat = { ...CANDIDAT_CONTACT };

describe("buildSlackMessage", () => {
  it("message conforme à la spec", () => {
    // Arrange
    const debut = new Date("2027-01-04T17:00:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, debut });

    // Assert
    expect(message).toBe(
      "⏰ Essai dans 2h — Inès Martin · Commis de cuisine (CDD) · FUGA Bastille · arrivée 18:00",
    );
  });

  it("arrivée en heure d'été", () => {
    // Arrange
    const debut = new Date("2027-03-28T01:30:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, contrat: "cdi", debut });

    // Assert
    expect(message).toContain("(CDI) · FUGA Bastille · arrivée 03:30");
  });

  it("échappe &, < et > (pas d'@channel injecté)", () => {
    // Arrange
    const debut = new Date("2027-01-04T17:00:00Z");

    // Act
    const message = buildSlackMessage({ ...candidat, prenom: "<!channel>", nom: "A&B", debut });

    // Assert
    expect(message).toContain("&lt;!channel&gt; A&amp;B");
    expect(message).not.toContain("<!channel>");
  });
});
