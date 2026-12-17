import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";
import {
  IBAN_EXEMPLE_TEST,
  adminSchema,
  candidatSchema,
  debriefSchema,
  essaiSchema,
  ibanValide,
  nirValide,
  rapportSchema,
  validerCv,
} from "./schemas";

/** Champs en erreur (premier segment du chemin), triés ; [] si valide. */
const erreurs = (schema: ZodType, input: unknown): string[] => {
  const r = schema.safeParse(input);
  if (r.success) return [];
  return [...new Set(r.error.issues.map((i) => String(i.path[0] ?? "_")))].sort();
};

const now = new Date("2027-01-01T10:00:00Z");

describe("candidatSchema", () => {
  const ok = {
    prenom: "Inès",
    nom: "Martin",
    email: "ines@example.com",
    telephone: "06 01 02 03 04",
    restaurantId: "5f1c7b3e-8f3a-4c57-9d0c-0b1a2c3d4e5f",
    poste: "cuisine",
    intitule: "Commis de cuisine",
    contrat: "cdd",
    notes: "",
  };
  it("fiche valide", () => expect(erreurs(candidatSchema, ok)).toEqual([]));
  it("normalise le téléphone (espaces, points, tirets, +33)", () => {
    const t = (telephone: string) => candidatSchema.parse({ ...ok, telephone }).telephone;
    expect(t("06 01 02 03 04")).toBe("0601020304");
    expect(t("06.01.02.03.04")).toBe("0601020304");
    expect(t("+33 6 01 02 03 04")).toBe("0601020304");
  });
  it("trim des noms", () =>
    expect(candidatSchema.parse({ ...ok, nom: "  Martin " }).nom).toBe("Martin"));
  it.each([["prenom"], ["nom"], ["intitule"]])("%s vide ou blanc", (champ) => {
    expect(erreurs(candidatSchema, { ...ok, [champ]: "   " })).toEqual([champ]);
  });
  it("email invalide", () =>
    expect(erreurs(candidatSchema, { ...ok, email: "ines@" })).toEqual(["email"]));
  it("téléphone invalide (lettres, trop court)", () => {
    expect(erreurs(candidatSchema, { ...ok, telephone: "abc" })).toEqual(["telephone"]);
    expect(erreurs(candidatSchema, { ...ok, telephone: "0601" })).toEqual(["telephone"]);
  });
  it("poste et contrat hors enum", () => {
    expect(erreurs(candidatSchema, { ...ok, poste: "bar" })).toEqual(["poste"]);
    expect(erreurs(candidatSchema, { ...ok, contrat: "stage" })).toEqual(["contrat"]);
  });
  it("restaurant non uuid", () =>
    expect(erreurs(candidatSchema, { ...ok, restaurantId: "bastille" })).toEqual(["restaurantId"]));
  it("notes facultatives, max 2000", () => {
    expect(erreurs(candidatSchema, { ...ok, notes: undefined })).toEqual([]);
    expect(erreurs(candidatSchema, { ...ok, notes: "x".repeat(2001) })).toEqual(["notes"]);
  });
});

describe("validerCv", () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
  const MO = 1024 * 1024;
  it("PDF valide", () => expect(validerCv({ mime: "application/pdf", taille: 1000, octets: pdf })).toBeNull());
  it("exactement 2 Mo : OK", () =>
    expect(validerCv({ mime: "application/pdf", taille: 2 * MO, octets: pdf })).toBeNull());
  it("2 Mo + 1 octet : refusé", () =>
    expect(validerCv({ mime: "application/pdf", taille: 2 * MO + 1, octets: pdf })).toMatch(/2 Mo/));
  it("fichier vide : refusé", () =>
    expect(validerCv({ mime: "application/pdf", taille: 0, octets: pdf })).not.toBeNull());
  it("mime non PDF : refusé", () =>
    expect(validerCv({ mime: "image/png", taille: 100, octets: pdf })).toMatch(/PDF/));
  it("mime PDF mais octets %PDF absents (faux PDF) : refusé", () =>
    expect(
      validerCv({ mime: "application/pdf", taille: 100, octets: new Uint8Array([1, 2, 3, 4, 5]) }),
    ).toMatch(/PDF/));
  it("octets trop courts : refusé", () =>
    expect(validerCv({ mime: "application/pdf", taille: 2, octets: new Uint8Array([0x25, 0x50]) })).not.toBeNull());
});

describe("rapportSchema", () => {
  const point = { texte: "x", citation: "y" };
  const ok = { points_forts: [point], points_vigilance: [], experience: point, disponibilites: { texte: "non mentionné", citation: null } };
  it("valide", () => expect(erreurs(rapportSchema, ok)).toEqual([]));
  it("texte vide refusé", () =>
    expect(erreurs(rapportSchema, { ...ok, experience: { texte: " ", citation: null } })).toEqual(["experience"]));
  it("citation absente (undefined) refusée : doit être string ou null", () =>
    expect(erreurs(rapportSchema, { ...ok, experience: { texte: "x" } })).toEqual(["experience"]));
  it("champ manquant", () => {
    const sans = Object.fromEntries(Object.entries(ok).filter(([k]) => k !== "disponibilites"));
    expect(erreurs(rapportSchema, sans)).toEqual(["disponibilites"]);
  });
  it("max 10 points forts", () =>
    expect(erreurs(rapportSchema, { ...ok, points_forts: Array(11).fill(point) })).toEqual(["points_forts"]));
});

describe("essaiSchema (début futur, fin > début)", () => {
  const schema = essaiSchema(now);
  const d = (s: string) => new Date(s);
  it("valide", () =>
    expect(erreurs(schema, { debut: d("2027-01-04T17:00:00Z"), fin: d("2027-01-04T22:00:00Z") })).toEqual([]));
  it("début dans le passé", () =>
    expect(erreurs(schema, { debut: d("2026-12-31T17:00:00Z"), fin: d("2027-01-04T22:00:00Z") })).toEqual(["debut"]));
  it("début = maintenant : refusé", () =>
    expect(erreurs(schema, { debut: now, fin: d("2027-01-04T22:00:00Z") })).toEqual(["debut"]));
  it("fin = début : refusé", () =>
    expect(erreurs(schema, { debut: d("2027-01-04T17:00:00Z"), fin: d("2027-01-04T17:00:00Z") })).toEqual(["fin"]));
  it("fin avant début", () =>
    expect(erreurs(schema, { debut: d("2027-01-04T17:00:00Z"), fin: d("2027-01-04T16:00:00Z") })).toEqual(["fin"]));
  it("date invalide", () =>
    expect(erreurs(schema, { debut: new Date("nope"), fin: d("2027-01-04T22:00:00Z") })).toContain("debut"));
});

describe("debriefSchema (selon contrat)", () => {
  // essai le 04/01/2027 à 18h Paris
  const dateEssai = new Date("2027-01-04T17:00:00Z");
  const s = (contrat: "cdi" | "cdd" | "extra") => debriefSchema({ contrat, dateEssai });
  const base = { decision: true, explication: "Très bon essai" };

  it("explication obligatoire, quelle que soit la décision", () => {
    expect(erreurs(s("cdi"), { decision: true, explication: "", dateDebut: "2027-01-05" })).toEqual(["explication"]);
    expect(erreurs(s("cdi"), { decision: false, explication: "  " })).toEqual(["explication"]);
  });
  it("décision obligatoire et booléenne", () => {
    expect(erreurs(s("cdi"), { explication: "x", dateDebut: "2027-01-05" })).toEqual(["decision"]);
    expect(erreurs(s("cdi"), { decision: "oui", explication: "x" })).toEqual(["decision"]);
  });

  describe("décision non", () => {
    it("valide sans dates ni heures (null et '' acceptés)", () => {
      expect(erreurs(s("extra"), { decision: false, explication: "Non" })).toEqual([]);
      expect(erreurs(s("extra"), { decision: false, explication: "Non", dateDebut: "", dateFin: null, heuresSemaine: null })).toEqual([]);
    });
    it.each([["dateDebut", "2027-01-05"], ["dateFin", "2027-02-05"], ["heuresSemaine", 10]])(
      "%s fourni : rejeté",
      (champ, valeur) => {
        expect(erreurs(s("extra"), { decision: false, explication: "Non", [champ]: valeur })).toEqual([champ]);
      },
    );
  });

  describe("CDI", () => {
    it("début seul : valide", () => expect(erreurs(s("cdi"), { ...base, dateDebut: "2027-01-05" })).toEqual([]));
    it("début manquant", () => expect(erreurs(s("cdi"), base)).toEqual(["dateDebut"]));
    it("fin ou heures fournies : rejetés", () => {
      expect(erreurs(s("cdi"), { ...base, dateDebut: "2027-01-05", dateFin: "2027-02-01" })).toEqual(["dateFin"]);
      expect(erreurs(s("cdi"), { ...base, dateDebut: "2027-01-05", heuresSemaine: 35 })).toEqual(["heuresSemaine"]);
    });
  });

  describe("CDD", () => {
    const cdd = { ...base, dateDebut: "2027-01-05", dateFin: "2027-03-31" };
    it("début et fin : valide", () => expect(erreurs(s("cdd"), cdd)).toEqual([]));
    it("fin manquante", () => expect(erreurs(s("cdd"), { ...base, dateDebut: "2027-01-05" })).toEqual(["dateFin"]));
    it("fin = début : valide (≥)", () =>
      expect(erreurs(s("cdd"), { ...base, dateDebut: "2027-01-05", dateFin: "2027-01-05" })).toEqual([]));
    it("fin avant début", () =>
      expect(erreurs(s("cdd"), { ...base, dateDebut: "2027-01-05", dateFin: "2027-01-04" })).toEqual(["dateFin"]));
    it("heures fournies : rejetées", () => expect(erreurs(s("cdd"), { ...cdd, heuresSemaine: 35 })).toEqual(["heuresSemaine"]));
  });

  describe("extra", () => {
    const extra = { ...base, dateDebut: "2027-01-05", dateFin: "2027-02-05", heuresSemaine: 12 };
    it("début, fin, heures : valide", () => expect(erreurs(s("extra"), extra)).toEqual([]));
    it("heures manquantes", () => expect(erreurs(s("extra"), { ...extra, heuresSemaine: undefined })).toEqual(["heuresSemaine"]));
    it.each([[1, true], [48, true], [0, false], [49, false], [-5, false], [12.5, false], [NaN, false]])(
      "heures = %s → valide : %s",
      (h, valide) => {
        expect(erreurs(s("extra"), { ...extra, heuresSemaine: h })).toEqual(valide ? [] : ["heuresSemaine"]);
      },
    );
    it("heures en string numérique (formulaire) : refusées (coercition faite en amont)", () =>
      expect(erreurs(s("extra"), { ...extra, heuresSemaine: "12" })).toEqual(["heuresSemaine"]));
  });

  describe("début ≥ date d'essai (jour Paris)", () => {
    it("même jour que l'essai : valide", () =>
      expect(erreurs(s("cdi"), { ...base, dateDebut: "2027-01-04" })).toEqual([]));
    it("veille de l'essai : refusé", () =>
      expect(erreurs(s("cdi"), { ...base, dateDebut: "2027-01-03" })).toEqual(["dateDebut"]));
    it("essai à 23:30Z = 00:30 le lendemain à Paris : début le 04 refusé", () => {
      const tard = debriefSchema({ contrat: "cdi", dateEssai: new Date("2027-01-04T23:30:00Z") });
      expect(erreurs(tard, { ...base, dateDebut: "2027-01-04" })).toEqual(["dateDebut"]);
      expect(erreurs(tard, { ...base, dateDebut: "2027-01-05" })).toEqual([]);
    });
    it("essai déjà passé : le débrief reste possible", () => {
      const passe = debriefSchema({ contrat: "cdi", dateEssai: new Date("2020-01-01T10:00:00Z") });
      expect(erreurs(passe, { ...base, dateDebut: "2027-01-05" })).toEqual([]);
    });
  });

  describe("dates mal formées", () => {
    it.each(["2027-02-30", "05/01/2027", "2027-1-5", "n'importe quoi"])("%s", (v) => {
      expect(erreurs(s("cdi"), { ...base, dateDebut: v })).toEqual(["dateDebut"]);
    });
    it("29/02 d'une année bissextile OK, non bissextile refusé", () => {
      expect(erreurs(s("cdi"), { ...base, dateDebut: "2028-02-29" })).toEqual([]);
      expect(erreurs(s("cdi"), { ...base, dateDebut: "2027-02-29" })).toEqual(["dateDebut"]);
    });
  });

  it("le contrat envoyé par le client est ignoré (celui de la base prime)", () => {
    // un client qui prétend « cdi » alors que la base dit « extra » → heures exigées
    expect(erreurs(s("extra"), { ...base, contrat: "cdi", dateDebut: "2027-01-05", dateFin: "2027-02-05" })).toEqual(["heuresSemaine"]);
  });
});

describe("nirValide", () => {
  it("exemple officiel (clé 80)", () => expect(nirValide("269054958815780")).toBe(true));
  it("espaces tolérés", () => expect(nirValide("2 69 05 49 588 157 80")).toBe(true));
  it("mauvaise clé", () => expect(nirValide("269054958815781")).toBe(false));
  it("reste 0 → clé 97 (et non 00)", () => {
    expect(nirValide("100000000004797")).toBe(true);
    expect(nirValide("100000000004700")).toBe(false);
  });
  it("14 ou 16 chiffres", () => {
    expect(nirValide("26905495881578")).toBe(false);
    expect(nirValide("2690549588157800")).toBe(false);
  });
  it("lettres refusées (Corse 2A/2B non gérée)", () => {
    expect(nirValide("2A0549588157 80")).toBe(false);
    expect(nirValide("abcdefghijklmno")).toBe(false);
  });
  it("vide", () => expect(nirValide("")).toBe(false));
});

describe("ibanValide", () => {
  it("IBAN français valide", () => expect(ibanValide(IBAN_EXEMPLE_TEST)).toBe(true));
  it("espaces et minuscules tolérés", () => expect(ibanValide("fr14 2004 1010 0505 0001 3m02 606")).toBe(true));
  it("autre pays (GB)", () => expect(ibanValide("GB82 WEST 1234 5698 7654 32")).toBe(true));
  it("un chiffre modifié", () => expect(ibanValide("FR1420041010050500013M02607")).toBe(false));
  it("clé modifiée", () => expect(ibanValide("FR1520041010050500013M02606")).toBe(false));
  it("trop court / trop long / vide / caractères spéciaux", () => {
    expect(ibanValide("FR14")).toBe(false);
    expect(ibanValide("FR14" + "2".repeat(40))).toBe(false);
    expect(ibanValide("")).toBe(false);
    expect(ibanValide("FR14-2004-1010-0505-0001-3M02-606")).toBe(false);
  });
  it("doit commencer par 2 lettres", () => expect(ibanValide("1420041010050500013M02606FR")).toBe(false));
});

describe("adminSchema", () => {
  const schema = adminSchema(now);
  const ok = {
    dateNaissance: "2001-04-12",
    adresse: "12 rue de la Roquette, 75011 Paris",
    nir: "269054958815780",
    iban: IBAN_EXEMPLE_TEST,
    salaireHoraire: 12.5,
  };
  it("valide", () => expect(erreurs(schema, ok)).toEqual([]));
  it("normalise NIR et IBAN (sans espaces, IBAN en majuscules)", () => {
    const r = schema.parse({ ...ok, nir: "2 69 05 49 588 157 80", iban: "fr14 2004 1010 0505 0001 3m02 606" });
    expect(r.nir).toBe("269054958815780");
    expect(r.iban).toBe(IBAN_EXEMPLE_TEST);
  });
  it("NIR et IBAN invalides signalés par champ", () => {
    expect(erreurs(schema, { ...ok, nir: "269054958815781" })).toEqual(["nir"]);
    expect(erreurs(schema, { ...ok, iban: "FR1520041010050500013M02606" })).toEqual(["iban"]);
  });
  it("tout vide : tous les champs signalés", () =>
    expect(erreurs(schema, {})).toEqual(["adresse", "dateNaissance", "iban", "nir", "salaireHoraire"]));
  it("adresse trop courte", () => expect(erreurs(schema, { ...ok, adresse: "Rue" })).toEqual(["adresse"]));

  describe("date de naissance", () => {
    it("future", () => expect(erreurs(schema, { ...ok, dateNaissance: "2027-06-01" })).toEqual(["dateNaissance"]));
    it("moins de 16 ans", () => expect(erreurs(schema, { ...ok, dateNaissance: "2012-01-01" })).toEqual(["dateNaissance"]));
    it("16 ans pile (anniversaire = jour de référence) : valide", () =>
      expect(erreurs(schema, { ...ok, dateNaissance: "2011-01-01" })).toEqual([]));
    it("16 ans demain : refusé", () =>
      expect(erreurs(schema, { ...ok, dateNaissance: "2011-01-02" })).toEqual(["dateNaissance"]));
    it("plus de 100 ans (faute de frappe)", () =>
      expect(erreurs(schema, { ...ok, dateNaissance: "1900-01-01" })).toEqual(["dateNaissance"]));
    it("date impossible", () => expect(erreurs(schema, { ...ok, dateNaissance: "2001-13-01" })).toEqual(["dateNaissance"]));
  });

  describe("salaire horaire (> 0, ≤ 100, 2 décimales)", () => {
    it.each([[0.01, true], [12.5, true], [12.35, true], [100, true], [0, false], [-1, false], [100.01, false], [12.345, false], [NaN, false], [Infinity, false]])(
      "%s → valide : %s",
      (v, valide) => expect(erreurs(schema, { ...ok, salaireHoraire: v })).toEqual(valide ? [] : ["salaireHoraire"]),
    );
  });
});
