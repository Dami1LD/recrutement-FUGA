import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import {
  buildPayfitEmployee,
  buildSkelloShift,
  buildSlackMessage,
  masquerIban,
  masquerNir,
} from "./payloads";
import { IBAN_EXEMPLE_TEST } from "./schemas";

const candidat = {
  prenom: "Inès",
  nom: "Martin",
  email: "ines@example.com",
  telephone: "0601020304",
  intitule: "Commis de cuisine",
  restaurant: "FUGA Bastille",
};
const debut = new Date("2027-01-04T17:00:00Z"); // 18:00 Paris
const fin = new Date("2027-01-04T22:00:00Z"); // 23:00 Paris
const admin = {
  dateNaissance: "2001-04-12",
  adresse: "12 rue de la Roquette, 75011 Paris",
  nir: "269054958815780",
  iban: IBAN_EXEMPLE_TEST,
  salaireHoraire: 12.5,
};

describe("buildSkelloShift", () => {
  it("payload conforme à la spec (heure Paris, hiver)", () => {
    expect(buildSkelloShift({ ...candidat, contrat: "cdd", debut, fin })).toEqual({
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
  it("heure d'été : +02:00", () => {
    const r = buildSkelloShift({
      ...candidat,
      contrat: "extra",
      debut: new Date("2027-07-14T16:00:00Z"),
      fin: new Date("2027-07-14T21:00:00Z"),
    });
    expect(r.skello_shift.starts_at).toBe("2027-07-14T18:00:00+02:00");
    expect(r.skello_shift.note).toBe("Essai candidat - EXTRA");
  });
  it("essai à cheval sur le passage à l'heure d'été (28/03/2027)", () => {
    const r = buildSkelloShift({
      ...candidat,
      contrat: "cdi",
      debut: new Date("2027-03-27T22:00:00Z"), // 23:00 CET
      fin: new Date("2027-03-28T02:00:00Z"), // 04:00 CEST
    });
    expect(r.skello_shift.starts_at).toBe("2027-03-27T23:00:00+01:00");
    expect(r.skello_shift.ends_at).toBe("2027-03-28T04:00:00+02:00");
  });
});

describe("buildSlackMessage", () => {
  it("message conforme à la spec", () => {
    expect(buildSlackMessage({ ...candidat, contrat: "cdd", debut })).toBe(
      "⏰ Essai dans 2h — Inès Martin · Commis de cuisine (CDD) · FUGA Bastille · arrivée 18:00",
    );
  });
  it("arrivée en heure d'été", () => {
    expect(
      buildSlackMessage({ ...candidat, contrat: "cdi", debut: new Date("2027-03-28T01:30:00Z") }),
    ).toContain("(CDI) · FUGA Bastille · arrivée 03:30");
  });
  it("pas d'interprétation du contenu (mrkdwn Slack) : caractères <>& échappés", () => {
    const m = buildSlackMessage({ ...candidat, prenom: "<!channel>", contrat: "cdi", debut });
    expect(m).not.toContain("<!channel>");
    expect(m).toContain("&lt;!channel&gt;");
  });
});

describe("masques", () => {
  it("NIR entièrement masqué", () => expect(masquerNir("269054958815780")).toBe("•••"));
  it("IBAN : 4 premiers + 4 derniers", () =>
    expect(masquerIban(IBAN_EXEMPLE_TEST)).toBe("FR14 •••• 2606"));
  it("IBAN avec espaces", () => expect(masquerIban("FR14 2004 1010 0505 0001 3M02 606")).toBe("FR14 •••• 2606"));
  it("IBAN trop court : tout masqué", () => expect(masquerIban("FR1")).toBe("•••"));
});

describe("buildPayfitEmployee", () => {
  const debriefCdd = { decision: true as const, dateDebut: "2027-01-05", dateFin: "2027-03-31" };

  it("CDD : payload conforme, NIR et IBAN masqués", () => {
    expect(
      buildPayfitEmployee({ ...candidat, contrat: "cdd", debrief: debriefCdd, admin }),
    ).toEqual({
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
    const r = buildPayfitEmployee({
      ...candidat,
      contrat: "cdi",
      debrief: { decision: true, dateDebut: "2027-01-05" },
      admin,
    });
    expect("endDate" in r.payfit_employee).toBe(false);
    expect(r.payfit_employee.contractType).toBe("CDI");
  });
  it("extra : heures hebdo incluses", () => {
    const r = buildPayfitEmployee({
      ...candidat,
      contrat: "extra",
      debrief: { decision: true, dateDebut: "2027-01-05", dateFin: "2027-02-05", heuresSemaine: 12 },
      admin,
    });
    expect(r.payfit_employee.weeklyHours).toBe(12);
  });
  it("ne contient jamais le NIR ni l'IBAN en clair", () => {
    const json = JSON.stringify(buildPayfitEmployee({ ...candidat, contrat: "cdd", debrief: debriefCdd, admin }));
    expect(json).not.toContain(admin.nir);
    expect(json).not.toContain(admin.iban);
    expect(json).not.toContain("2004 1010");
  });
  it("débrief négatif : pas de payload (erreur)", () => {
    expect(() =>
      buildPayfitEmployee({
        ...candidat,
        contrat: "cdd",
        debrief: { decision: false } as never,
        admin,
      }),
    ).toThrow(DomainError);
  });
});
