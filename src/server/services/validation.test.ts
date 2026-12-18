import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CandidatContact } from "@/domain/types/candidat";
import type { Contrat } from "@/domain/types/contrat";
import { db } from "../db/client";
import { candidats, infosAdmin } from "../db/schema";
import {
  ADMIN_VALIDE,
  ID_INCONNU,
  champsRejetes,
  codeRejet,
  insererAdmin,
  insererCandidat,
  insererDebrief,
  jourIso,
  viderTables,
} from "../__fixtures__/db-test";
import { obtenirPayfit, validerRH } from "./validation";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const CONTACT: CandidatContact = {
  prenom: "Inès",
  nom: "Martin",
  email: "ines@example.com",
  telephone: "0601020304",
  intitule: "Commis de cuisine",
  restaurant: "FUGA Bastille",
  contrat: "cdd",
};

const fiche = async (id: string) => (await db.select().from(candidats).where(eq(candidats.id, id)))[0];
const admins = (id: string) => db.select().from(infosAdmin).where(eq(infosAdmin.candidatId, id));

/** Fiche en DEBRIEF_FAIT avec un débrief positif (ou négatif). */
async function ficheDebriefee(decision = true, contrat: Contrat = "cdd") {
  const id = await insererCandidat(db, { statut: "DEBRIEF_FAIT", contrat });
  await insererDebrief(db, id, decision ? {} : { decision: false, explication: "Trop lent", dateDebut: null, dateFin: null });
  return id;
}

beforeEach(() => viderTables(db));

describe("validerRH : débrief positif", () => {
  it("VALIDE_RH et infos administratives enregistrées", async () => {
    // Arrange
    const id = await ficheDebriefee();

    // Act
    await validerRH("RH", id, ADMIN_VALIDE);

    // Assert
    expect((await fiche(id)).statut).toBe("VALIDE_RH");
    expect((await admins(id))[0]).toMatchObject({
      dateNaissance: "2000-01-01",
      nir: "269054958815780",
      iban: "FR1420041010050500013M02606",
      salaireHoraire: "12.5",
    });
  });

  it("normalise NIR et IBAN (espaces, minuscules) avant stockage", async () => {
    // Arrange
    const id = await ficheDebriefee();

    // Act
    await validerRH("RH", id, { ...ADMIN_VALIDE, nir: "2 69 05 49 588 157 80", iban: "fr14 2004 1010 0505 0001 3m02 606" });

    // Assert
    expect((await admins(id))[0]).toMatchObject({ nir: "269054958815780", iban: "FR1420041010050500013M02606" });
  });

  it.each([
    ["saisie absente", undefined, ["_"]],
    ["saisie vide", {}, ["adresse", "dateNaissance", "iban", "nir", "salaireHoraire"]],
    ["NIR invalide", { ...ADMIN_VALIDE, nir: "269054958815781" }, ["nir"]],
    ["NIR Corse refusé", { ...ADMIN_VALIDE, nir: "2A9054958815780" }, ["nir"]],
    ["IBAN invalide", { ...ADMIN_VALIDE, iban: "FR1420041010050500013M02607" }, ["iban"]],
    ["salaire nul", { ...ADMIN_VALIDE, salaireHoraire: 0 }, ["salaireHoraire"]],
    ["salaire > 100 €", { ...ADMIN_VALIDE, salaireHoraire: 100.01 }, ["salaireHoraire"]],
    ["salaire à 3 décimales", { ...ADMIN_VALIDE, salaireHoraire: 12.505 }, ["salaireHoraire"]],
    ["moins de 16 ans", { ...ADMIN_VALIDE, dateNaissance: jourIso(-365 * 10) }, ["dateNaissance"]],
    ["plus de 100 ans", { ...ADMIN_VALIDE, dateNaissance: "1900-01-01" }, ["dateNaissance"]],
    ["adresse trop courte", { ...ADMIN_VALIDE, adresse: "12 A" }, ["adresse"]],
  ])("%s → rejeté, fiche toujours en DEBRIEF_FAIT sans infos admin", async (_cas, saisie, attendu) => {
    // Arrange
    const id = await ficheDebriefee();

    // Act
    const rejetes = await champsRejetes(validerRH("RH", id, saisie));

    // Assert
    expect(rejetes).toEqual([...attendu].sort());
    expect((await fiche(id)).statut).toBe("DEBRIEF_FAIT");
    expect(await admins(id)).toHaveLength(0);
  });

  it("salaire 100 € (borne haute) et 0,01 € (borne basse) acceptés", async () => {
    // Arrange
    const [a, b] = [await ficheDebriefee(), await ficheDebriefee()];

    // Act
    await validerRH("RH", a, { ...ADMIN_VALIDE, salaireHoraire: 100 });
    await validerRH("RH", b, { ...ADMIN_VALIDE, salaireHoraire: 0.01 });

    // Assert
    expect([(await admins(a))[0].salaireHoraire, (await admins(b))[0].salaireHoraire]).toEqual(["100", "0.01"]);
  });
});

describe("validerRH : débrief négatif", () => {
  it("REFUSE avec motif tiré du débrief, saisie admin ignorée", async () => {
    // Arrange
    const id = await ficheDebriefee(false);

    // Act
    await validerRH("RH", id, { nimporte: "quoi" });

    // Assert
    expect(await fiche(id)).toMatchObject({ statut: "REFUSE", motifRefus: "Débrief négatif : Trop lent" });
    expect(await admins(id)).toHaveLength(0);
  });
});

describe("validerRH : rôle, statut, existence", () => {
  it.each([
    ["positif", true],
    ["négatif", false],
  ])("rôle TERRAIN refusé (débrief %s), fiche inchangée", async (_cas, decision) => {
    // Arrange
    const id = await ficheDebriefee(decision);

    // Act
    const code = await codeRejet(validerRH("TERRAIN", id, ADMIN_VALIDE));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect((await fiche(id)).statut).toBe("DEBRIEF_FAIT");
  });

  it("sans débrief → TRANSITION_INVALIDE", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });

    // Act
    const code = await codeRejet(validerRH("RH", id, ADMIN_VALIDE));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
  });

  it("déjà VALIDE_RH → DEJA_TRAITE, une seule ligne d'infos admin", async () => {
    // Arrange
    const id = await ficheDebriefee();
    await validerRH("RH", id, ADMIN_VALIDE);

    // Act
    const code = await codeRejet(validerRH("RH", id, ADMIN_VALIDE));

    // Assert
    expect(code).toBe("DEJA_TRAITE");
    expect(await admins(id)).toHaveLength(1);
  });

  it("fiche inconnue → TRANSITION_INVALIDE (aucun débrief)", async () => {
    // Arrange / Act
    const code = await codeRejet(validerRH("RH", ID_INCONNU, ADMIN_VALIDE));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
  });

  it("double clic : une seule validation, l'autre appel est DEJA_TRAITE", async () => {
    // Arrange
    const id = await ficheDebriefee();

    // Act
    const codes = await Promise.all([codeRejet(validerRH("RH", id, ADMIN_VALIDE)), codeRejet(validerRH("RH", id, ADMIN_VALIDE))]);

    // Assert
    expect(codes.filter((c) => c === "DEJA_TRAITE")).toHaveLength(1);
    expect(await admins(id)).toHaveLength(1);
  });
});

describe("obtenirPayfit", () => {
  it("null sans débrief ni infos admin", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const payfit = await obtenirPayfit(id, CONTACT);

    // Assert
    expect(payfit).toBeNull();
  });

  it("null si le débrief est positif mais les infos admin manquent", async () => {
    // Arrange
    const id = await ficheDebriefee();

    // Act
    const payfit = await obtenirPayfit(id, CONTACT);

    // Assert
    expect(payfit).toBeNull();
  });

  it("null si le débrief est négatif, même avec des infos admin", async () => {
    // Arrange
    const id = await ficheDebriefee(false);
    await insererAdmin(db, id);

    // Act
    const payfit = await obtenirPayfit(id, CONTACT);

    // Assert
    expect(payfit).toBeNull();
  });

  it("CDD : payload complet, NIR et IBAN masqués, salaire en nombre", async () => {
    // Arrange
    const id = await ficheDebriefee(true, "cdd");
    await insererAdmin(db, id);

    // Act
    const payfit = await obtenirPayfit(id, CONTACT);

    // Assert
    expect(payfit?.payfit_employee).toMatchObject({
      firstName: "Inès",
      contractType: "CDD",
      startDate: jourIso(10),
      endDate: jourIso(40),
      hourlyRate: 12.5,
      socialSecurityNumber: "•••",
      iban: "FR14 •••• 2606",
    });
    expect(JSON.stringify(payfit)).not.toContain("269054958815780");
    expect(payfit?.payfit_employee).not.toHaveProperty("weeklyHours");
  });

  it("CDI : pas de endDate", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "VALIDE_RH", contrat: "cdi" });
    await insererDebrief(db, id, { dateFin: null });
    await insererAdmin(db, id);

    // Act
    const payfit = await obtenirPayfit(id, { ...CONTACT, contrat: "cdi" });

    // Assert
    expect(payfit?.payfit_employee).not.toHaveProperty("endDate");
  });

  it("extra : weeklyHours présent", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "VALIDE_RH", contrat: "extra" });
    await insererDebrief(db, id, { heuresSemaine: 12 });
    await insererAdmin(db, id);

    // Act
    const payfit = await obtenirPayfit(id, { ...CONTACT, contrat: "extra" });

    // Assert
    expect(payfit?.payfit_employee).toMatchObject({ contractType: "EXTRA", weeklyHours: 12 });
  });
});
