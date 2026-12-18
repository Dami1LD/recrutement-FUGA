import { describe, expect, it } from "vitest";
import { CANDIDAT_CONTACT } from "../__fixtures__";
import { buildSkelloShift } from "./skello";

const candidat = { ...CANDIDAT_CONTACT };

describe("buildSkelloShift", () => {
  it("payload conforme à la spec (hiver, +01:00)", () => {
    // Arrange
    const debut = new Date("2027-01-04T17:00:00Z");
    const fin = new Date("2027-01-04T22:00:00Z");

    // Act
    const payload = buildSkelloShift({ ...candidat, debut, fin });

    // Assert
    expect(payload).toEqual({
      skello_shift: {
        site: "FUGA Bastille",
        employee_name: "Inès Martin (essai)",
        position: "Commis de cuisine",
        starts_at: "2027-01-04T18:00:00+01:00",
        ends_at: "2027-01-04T23:00:00+01:00",
        note: "Essai candidat - CDD",
      },
    });
  });

  it("été : +02:00, note en majuscules", () => {
    // Arrange
    const debut = new Date("2027-07-14T16:00:00Z");
    const fin = new Date("2027-07-14T21:00:00Z");

    // Act
    const { skello_shift } = buildSkelloShift({ ...candidat, contrat: "extra", debut, fin });

    // Assert
    expect([skello_shift.starts_at, skello_shift.note]).toEqual([
      "2027-07-14T18:00:00+02:00",
      "Essai candidat - EXTRA",
    ]);
  });

  it("essai à cheval sur le passage à l'heure d'été (28/03/2027)", () => {
    // Arrange
    const debut = new Date("2027-03-27T22:00:00Z"); // 23:00 CET
    const fin = new Date("2027-03-28T02:00:00Z"); // 04:00 CEST

    // Act
    const { skello_shift } = buildSkelloShift({ ...candidat, contrat: "cdi", debut, fin });

    // Assert
    expect([skello_shift.starts_at, skello_shift.ends_at]).toEqual([
      "2027-03-27T23:00:00+01:00",
      "2027-03-28T04:00:00+02:00",
    ]);
  });
});
