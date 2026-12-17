import { describe, expect, it } from "vitest";
import {
  dateParis,
  estDansLeFutur,
  formatHeureParis,
  parisVersUtc,
  rappelDu,
  versIsoParis,
} from "./dates";

const utc = (s: string) => new Date(s);

describe("rappelDu (fenêtre 2h, 0 < début − maintenant ≤ 2h)", () => {
  const now = utc("2027-01-04T15:00:00Z");
  it("dans 90 min : dû", () => expect(rappelDu(utc("2027-01-04T16:30:00Z"), now)).toBe(true));
  it("pile 2h : dû (borne incluse)", () =>
    expect(rappelDu(utc("2027-01-04T17:00:00Z"), now)).toBe(true));
  it("2h et 1 ms : pas encore", () =>
    expect(rappelDu(new Date(now.getTime() + 2 * 3600_000 + 1), now)).toBe(false));
  it("début = maintenant : pas dû (déjà commencé)", () => expect(rappelDu(now, now)).toBe(false));
  it("déjà commencé : pas dû", () => expect(rappelDu(utc("2027-01-04T14:00:00Z"), now)).toBe(false));
  it("dans 1 ms : dû", () => expect(rappelDu(new Date(now.getTime() + 1), now)).toBe(true));
});

describe("heure d'été 28/03/2027 (02:00 → 03:00)", () => {
  // 03:30 CEST = 01:30Z. Il y a 2h réelles à 23:30Z la veille (00:30 CET locale).
  const debut = utc("2027-03-28T01:30:00Z");
  it("fenêtre en temps réel, pas en heure murale", () => {
    expect(rappelDu(debut, utc("2027-03-27T23:30:00Z"))).toBe(true);
    expect(rappelDu(debut, utc("2027-03-27T23:29:59Z"))).toBe(false);
  });
  it("affichage Paris : 03:30 et offset +02:00", () => {
    expect(formatHeureParis(debut)).toBe("03:30");
    expect(versIsoParis(debut)).toBe("2027-03-28T03:30:00+02:00");
  });
  it("veille à 23:30 locale = +01:00", () => {
    expect(versIsoParis(utc("2027-03-27T22:30:00Z"))).toBe("2027-03-27T23:30:00+01:00");
  });
});

describe("affichage Paris", () => {
  it("hiver +01:00", () => {
    const d = utc("2027-01-04T17:00:00Z");
    expect(versIsoParis(d)).toBe("2027-01-04T18:00:00+01:00");
    expect(formatHeureParis(d)).toBe("18:00");
    expect(dateParis(d)).toBe("2027-01-04");
  });
  it("été +02:00", () => {
    expect(versIsoParis(utc("2027-07-14T16:00:00Z"))).toBe("2027-07-14T18:00:00+02:00");
  });
  it("23:30Z en hiver = lendemain à Paris", () => {
    expect(dateParis(utc("2027-01-04T23:30:00Z"))).toBe("2027-01-05");
  });
  it("22:30Z en été = lendemain à Paris", () => {
    expect(dateParis(utc("2027-07-14T22:30:00Z"))).toBe("2027-07-15");
  });
});

describe("parisVersUtc (saisie locale → UTC)", () => {
  it("hiver", () =>
    expect(parisVersUtc("2027-01-04", "18:00")?.toISOString()).toBe("2027-01-04T17:00:00.000Z"));
  it("été", () =>
    expect(parisVersUtc("2027-07-14", "18:00")?.toISOString()).toBe("2027-07-14T16:00:00.000Z"));
  it("heure inexistante (02:30 le 28/03/2027) : null", () =>
    expect(parisVersUtc("2027-03-28", "02:30")).toBeNull());
  it("juste après le saut : 03:00 CEST", () =>
    expect(parisVersUtc("2027-03-28", "03:00")?.toISOString()).toBe("2027-03-28T01:00:00.000Z"));
  it("heure ambiguë (02:30 le 31/10/2027) : première occurrence (CEST)", () =>
    expect(parisVersUtc("2027-10-31", "02:30")?.toISOString()).toBe("2027-10-31T00:30:00.000Z"));
  it("formats invalides : null", () => {
    expect(parisVersUtc("2027-02-30", "10:00")).toBeNull();
    expect(parisVersUtc("2027-01-04", "25:00")).toBeNull();
    expect(parisVersUtc("04/01/2027", "10:00")).toBeNull();
    expect(parisVersUtc("2027-01-04", "10h")).toBeNull();
  });
});

describe("estDansLeFutur", () => {
  const now = utc("2027-01-04T15:00:00Z");
  it("strictement futur", () => {
    expect(estDansLeFutur(new Date(now.getTime() + 1), now)).toBe(true);
    expect(estDansLeFutur(now, now)).toBe(false);
    expect(estDansLeFutur(new Date(now.getTime() - 1), now)).toBe(false);
  });
});
