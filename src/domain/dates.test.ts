import { describe, expect, it } from "vitest";
import {
  dateParis,
  dureeRestante,
  estDansLeFutur,
  datetimeLocalVersUtc,
  formatDateHeureParis,
  formatHeureParis,
  versDatetimeLocal,
  parisVersUtc,
  rappelDu,
  versIsoParis,
} from "./dates";

const utc = (s: string) => new Date(s);

describe("rappelDu : 0 < début − maintenant ≤ 2h", () => {
  const now = utc("2027-01-04T15:00:00Z");
  it.each([
    ["dans 90 min", utc("2027-01-04T16:30:00Z"), true],
    ["pile 2h (borne incluse)", utc("2027-01-04T17:00:00Z"), true],
    ["dans 1 ms", new Date(now.getTime() + 1), true],
    ["2h et 1 ms", new Date(now.getTime() + 2 * 3600_000 + 1), false],
    ["début = maintenant", now, false],
    ["déjà commencé", utc("2027-01-04T14:00:00Z"), false],
  ])("%s → %s", (_cas, debut, attendu) => {
    // Arrange : now fixé, début varié

    // Act
    const du = rappelDu(debut, now);

    // Assert
    expect(du).toBe(attendu);
  });
});

describe("heure d'été 28/03/2027 (02:00 → 03:00)", () => {
  const debut = utc("2027-03-28T01:30:00Z"); // 03:30 CEST

  it.each([
    ["2h réelles avant", utc("2027-03-27T23:30:00Z"), true],
    ["2h réelles + 1 s avant", utc("2027-03-27T23:29:59Z"), false],
  ])("fenêtre en temps réel, pas en heure murale : %s → %s", (_cas, now, attendu) => {
    // Arrange : un essai juste après le saut d'heure

    // Act
    const du = rappelDu(debut, now);

    // Assert
    expect(du).toBe(attendu);
  });

  it("affichage Paris : 03:30 et offset +02:00", () => {
    // Arrange : debut

    // Act
    const [heure, iso] = [formatHeureParis(debut), versIsoParis(debut)];

    // Assert
    expect([heure, iso]).toEqual(["03:30", "2027-03-28T03:30:00+02:00"]);
  });

  it("la veille à 23:30 locale est en +01:00", () => {
    // Arrange
    const veille = utc("2027-03-27T22:30:00Z");

    // Act
    const iso = versIsoParis(veille);

    // Assert
    expect(iso).toBe("2027-03-27T23:30:00+01:00");
  });
});

describe("affichage Paris", () => {
  it.each([
    ["hiver", "2027-01-04T17:00:00Z", "2027-01-04T18:00:00+01:00", "18:00", "2027-01-04"],
    ["été", "2027-07-14T16:00:00Z", "2027-07-14T18:00:00+02:00", "18:00", "2027-07-14"],
    ["23:30Z en hiver → lendemain", "2027-01-04T23:30:00Z", "2027-01-05T00:30:00+01:00", "00:30", "2027-01-05"],
    ["22:30Z en été → lendemain", "2027-07-14T22:30:00Z", "2027-07-15T00:30:00+02:00", "00:30", "2027-07-15"],
  ])("%s", (_cas, instant, isoAttendu, heureAttendue, jourAttendu) => {
    // Arrange
    const d = utc(instant);

    // Act
    const resultat = [versIsoParis(d), formatHeureParis(d), dateParis(d)];

    // Assert
    expect(resultat).toEqual([isoAttendu, heureAttendue, jourAttendu]);
  });
});

describe("parisVersUtc : saisie locale → UTC", () => {
  it.each([
    ["hiver", "2027-01-04", "18:00", "2027-01-04T17:00:00.000Z"],
    ["été", "2027-07-14", "18:00", "2027-07-14T16:00:00.000Z"],
    ["juste après le saut de printemps", "2027-03-28", "03:00", "2027-03-28T01:00:00.000Z"],
    ["heure ambiguë (retour d'automne) : 1re occurrence, CEST", "2027-10-31", "02:30", "2027-10-31T00:30:00.000Z"],
  ])("%s", (_cas, date, heure, attendu) => {
    // Arrange : date et heure murales

    // Act
    const instant = parisVersUtc(date, heure);

    // Assert
    expect(instant?.toISOString()).toBe(attendu);
  });

  it.each([
    ["heure inexistante (saut de printemps)", "2027-03-28", "02:30"],
    ["jour impossible", "2027-02-30", "10:00"],
    ["heure hors bornes", "2027-01-04", "25:00"],
    ["date au mauvais format", "04/01/2027", "10:00"],
    ["heure au mauvais format", "2027-01-04", "10h"],
  ])("%s → null", (_cas, date, heure) => {
    // Arrange : une saisie invalide

    // Act
    const instant = parisVersUtc(date, heure);

    // Assert
    expect(instant).toBeNull();
  });
});

describe("estDansLeFutur", () => {
  const now = utc("2027-01-04T15:00:00Z");
  it.each([
    ["+1 ms", new Date(now.getTime() + 1), true],
    ["maintenant", now, false],
    ["−1 ms", new Date(now.getTime() - 1), false],
  ])("%s → %s", (_cas, d, attendu) => {
    // Arrange : now fixé

    // Act
    const futur = estDansLeFutur(d, now);

    // Assert
    expect(futur).toBe(attendu);
  });
});

describe("dureeRestante", () => {
  const now = utc("2027-01-04T15:00:00Z");
  const apres = (ms: number) => new Date(now.getTime() + ms);
  const MIN = 60_000;
  it.each([
    ["2h pile", apres(120 * MIN), "2h"],
    ["1h30", apres(90 * MIN), "1h30"],
    ["1h05 (minutes sur 2 chiffres)", apres(65 * MIN), "1h05"],
    ["1h pile", apres(60 * MIN), "1h"],
    ["59 min", apres(59 * MIN), "59 min"],
    ["arrondi à la minute supérieure : 1h59m30s → 2h", apres(119.5 * MIN), "2h"],
    ["1 ms → 1 min", apres(1), "1 min"],
    ["48h", apres(48 * 60 * MIN), "48h"],
    ["maintenant", now, null],
    ["déjà commencé", apres(-5 * MIN), null],
  ])("%s → %s", (_cas, debut, attendu) => {
    // Arrange : now fixé, début varié

    // Act
    const duree = dureeRestante(debut, now);

    // Assert
    expect(duree).toBe(attendu);
  });
});

describe("datetime-local ↔ UTC et affichage", () => {
  it.each([
    ["hiver", "2027-01-04T18:00", "2027-01-04T17:00:00.000Z", "04/01/2027 18:00"],
    ["été", "2027-07-14T18:00", "2027-07-14T16:00:00.000Z", "14/07/2027 18:00"],
  ])("%s : aller-retour", (_cas, saisie, instantAttendu, affichage) => {
    // Arrange : saisie d'un formulaire

    // Act
    const instant = datetimeLocalVersUtc(saisie);

    // Assert
    expect(instant?.toISOString()).toBe(instantAttendu);
    expect(versDatetimeLocal(instant!)).toBe(saisie);
    expect(formatDateHeureParis(instant!)).toBe(affichage);
  });

  it.each([["", "vide"], ["2027-01-04", "sans heure"], ["2027-01-04T", "heure vide"], ["2027-03-28T02:30", "heure inexistante"]])(
    "%j (%s) → null",
    (saisie) => {
      // Arrange / Act
      const instant = datetimeLocalVersUtc(saisie);

      // Assert
      expect(instant).toBeNull();
    },
  );
});
