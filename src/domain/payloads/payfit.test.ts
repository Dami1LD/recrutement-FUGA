import { describe, expect, it } from "vitest";
import { CANDIDAT_CONTACT, IBAN_VALIDE, NIR_VALIDE } from "../__fixtures__";
import { buildPayfitEmployee } from "./payfit";

const admin = {
  dateNaissance: "2001-04-12",
  adresse: "12 rue de la Roquette, 75011 Paris",
  nir: NIR_VALIDE,
  iban: IBAN_VALIDE,
  salaireHoraire: 12.5,
};

describe("buildPayfitEmployee", () => {
  it("CDD : payload conforme, NIR et IBAN masqués", () => {
    // Arrange
    const debrief = { dateDebut: "2027-01-05", dateFin: "2027-03-31" };

    // Act
    const payload = buildPayfitEmployee({ ...CANDIDAT_CONTACT, debrief, admin });

    // Assert
    expect(payload).toEqual({
      payfit_employee: {
        firstName: "Inès",
        lastName: "Martin",
        birthDate: "2001-04-12",
        email: "ines@example.com",
        phone: "0601020304",
        address: "12 rue de la Roquette, 75011 Paris",
        socialSecurityNumber: "•••",
        iban: "FR14 •••• 2606",
        jobTitle: "Commis de cuisine",
        contractType: "CDD",
        startDate: "2027-01-05",
        endDate: "2027-03-31",
        hourlyRate: 12.5,
        establishment: "FUGA Bastille",
      },
    });
  });

  it("CDI : pas de endDate (clé absente)", () => {
    // Arrange
    const debrief = { dateDebut: "2027-01-05" };

    // Act
    const { payfit_employee } = buildPayfitEmployee({ ...CANDIDAT_CONTACT, contrat: "cdi", debrief, admin });

    // Assert
    expect("endDate" in payfit_employee).toBe(false);
    expect(payfit_employee.contractType).toBe("CDI");
  });

  it("extra : heures hebdomadaires incluses", () => {
    // Arrange
    const debrief = { dateDebut: "2027-01-05", dateFin: "2027-02-05", heuresSemaine: 12 };

    // Act
    const { payfit_employee } = buildPayfitEmployee({ ...CANDIDAT_CONTACT, contrat: "extra", debrief, admin });

    // Assert
    expect(payfit_employee.weeklyHours).toBe(12);
  });

  it("ne contient jamais le NIR ni l'IBAN en clair", () => {
    // Arrange
    const debrief = { dateDebut: "2027-01-05", dateFin: "2027-03-31" };

    // Act
    const json = JSON.stringify(buildPayfitEmployee({ ...CANDIDAT_CONTACT, debrief, admin }));

    // Assert
    expect(json).not.toContain(NIR_VALIDE);
    expect(json).not.toContain(IBAN_VALIDE);
    expect(json).not.toContain("2004 1010");
  });
});
