import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dateParis } from "@/domain/dates";
import type { Contrat } from "@/domain/types/contrat";
import { db } from "../db/client";
import { candidats, debriefs } from "../db/schema";
import {
  ID_INCONNU,
  champsRejetes,
  codeRejet,
  dansHeures,
  insererCandidat,
  insererDebrief,
  insererEssai,
  jourIso,
  viderTables,
} from "../__fixtures__/db-test";
import { enregistrer, obtenirDebrief } from "./debrief";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const statut = async (id: string) => (await db.select().from(candidats).where(eq(candidats.id, id)))[0].statut;
const lignes = (id: string) => db.select().from(debriefs).where(eq(debriefs.candidatId, id));

/** Fiche en ESSAI_PLANIFIE, essai demain. */
async function ficheEnEssai(contrat: Contrat = "cdd", debutEssai = dansHeures(24)) {
  const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE", contrat });
  await insererEssai(db, id, debutEssai);
  return id;
}

const OUI = { decision: true, explication: "Très bon essai" };

beforeEach(() => viderTables(db));

describe("obtenirDebrief", () => {
  it("null sans débrief", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const debrief = await obtenirDebrief(id);

    // Assert
    expect(debrief).toBeNull();
  });

  it("renvoie le débrief enregistré", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererDebrief(db, id, { explication: "Parfait" });

    // Act
    const debrief = await obtenirDebrief(id);

    // Assert
    expect(debrief).toMatchObject({ candidatId: id, decision: true, explication: "Parfait" });
  });
});

describe("enregistrer : cas valides", () => {
  it.each([
    ["cdi", { dateDebut: jourIso(10) }, { dateDebut: jourIso(10), dateFin: null, heuresSemaine: null }],
    [
      "cdd",
      { dateDebut: jourIso(10), dateFin: jourIso(40) },
      { dateDebut: jourIso(10), dateFin: jourIso(40), heuresSemaine: null },
    ],
    [
      "extra",
      { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 12 },
      { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 12 },
    ],
    ["extra", { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 1 }, { heuresSemaine: 1 }],
    ["extra", { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 48 }, { heuresSemaine: 48 }],
  ] as const)("%s : débrief positif stocké, fiche en DEBRIEF_FAIT", async (contrat, champs, attendu) => {
    // Arrange
    const id = await ficheEnEssai(contrat);

    // Act
    await enregistrer("TERRAIN", id, { ...OUI, ...champs });

    // Assert
    expect(await statut(id)).toBe("DEBRIEF_FAIT");
    expect((await lignes(id))[0]).toMatchObject({ decision: true, explication: "Très bon essai", ...attendu });
  });

  it("décision non : aucune date ni heure stockée", async () => {
    // Arrange
    const id = await ficheEnEssai("extra");

    // Act
    await enregistrer("TERRAIN", id, { decision: false, explication: "Pas assez rapide" });

    // Assert
    expect((await lignes(id))[0]).toMatchObject({ decision: false, dateDebut: null, dateFin: null, heuresSemaine: null });
    expect(await statut(id)).toBe("DEBRIEF_FAIT");
  });

  it("chaînes vides et null valent « non renseigné » (CDI avec dateFin vide)", async () => {
    // Arrange
    const id = await ficheEnEssai("cdi");

    // Act
    await enregistrer("TERRAIN", id, { ...OUI, dateDebut: jourIso(10), dateFin: "", heuresSemaine: null });

    // Assert
    expect((await lignes(id))[0]).toMatchObject({ dateFin: null, heuresSemaine: null });
  });

  it("essai déjà passé : le débrief reste possible", async () => {
    // Arrange
    const id = await ficheEnEssai("cdi", dansHeures(-72));

    // Act
    await enregistrer("TERRAIN", id, { ...OUI, dateDebut: jourIso(5) });

    // Assert
    expect(await statut(id)).toBe("DEBRIEF_FAIT");
  });

  it("début de contrat le jour même de l'essai accepté", async () => {
    // Arrange
    const debutEssai = dansHeures(48);
    const id = await ficheEnEssai("cdi", debutEssai);

    // Act
    await enregistrer("TERRAIN", id, { ...OUI, dateDebut: dateParis(debutEssai) });

    // Assert
    expect(await statut(id)).toBe("DEBRIEF_FAIT");
  });
});

describe("enregistrer : règles par contrat (contrat lu en base)", () => {
  it.each([
    ["cdi avec date de fin", "cdi", { dateDebut: jourIso(10), dateFin: jourIso(20) }, ["dateFin"]],
    ["cdi avec heures", "cdi", { dateDebut: jourIso(10), heuresSemaine: 10 }, ["heuresSemaine"]],
    ["cdd sans date de fin", "cdd", { dateDebut: jourIso(10) }, ["dateFin"]],
    ["cdd avec heures", "cdd", { dateDebut: jourIso(10), dateFin: jourIso(20), heuresSemaine: 10 }, ["heuresSemaine"]],
    ["extra sans heures", "extra", { dateDebut: jourIso(10), dateFin: jourIso(12) }, ["heuresSemaine"]],
    ["extra 0 h", "extra", { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 0 }, ["heuresSemaine"]],
    ["extra 49 h", "extra", { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 49 }, ["heuresSemaine"]],
    ["extra 10,5 h", "extra", { dateDebut: jourIso(10), dateFin: jourIso(12), heuresSemaine: 10.5 }, ["heuresSemaine"]],
    ["sans date de début", "cdi", {}, ["dateDebut"]],
    ["date de début invalide", "cdi", { dateDebut: "2027-02-30" }, ["dateDebut"]],
    ["fin avant début", "cdd", { dateDebut: jourIso(20), dateFin: jourIso(10) }, ["dateFin"]],
    ["début avant le jour de l'essai", "cdi", { dateDebut: jourIso(-5) }, ["dateDebut"]],
  ] as const)("%s → rejeté, rien n'est écrit", async (_cas, contrat, champs, attendu) => {
    // Arrange
    const id = await ficheEnEssai(contrat);

    // Act
    const rejetes = await champsRejetes(enregistrer("TERRAIN", id, { ...OUI, ...champs }));

    // Assert
    expect(rejetes).toEqual(attendu);
    expect(await statut(id)).toBe("ESSAI_PLANIFIE");
    expect(await lignes(id)).toHaveLength(0);
  });

  it("le contrat envoyé par le client est ignoré (client : extra, base : cdi)", async () => {
    // Arrange
    const id = await ficheEnEssai("cdi");

    // Act
    const rejetes = await champsRejetes(
      enregistrer("TERRAIN", id, { ...OUI, contrat: "extra", dateDebut: jourIso(10), heuresSemaine: 20 }),
    );

    // Assert
    expect(rejetes).toEqual(["heuresSemaine"]);
  });

  it.each([
    ["décision absente", { explication: "x" }, ["decision"]],
    ["explication vide", { decision: true, explication: "", dateDebut: jourIso(10), dateFin: jourIso(20) }, ["explication"]],
    ["décision non avec date", { decision: false, explication: "x", dateDebut: jourIso(10) }, ["dateDebut"]],
    ["décision non avec heures", { decision: false, explication: "x", heuresSemaine: 5 }, ["heuresSemaine"]],
    ["saisie non objet", "n'importe quoi", ["_"]],
  ] as const)("cdd : %s → rejeté", async (_cas, saisie, attendu) => {
    // Arrange
    const id = await ficheEnEssai("cdd");

    // Act
    const rejetes = await champsRejetes(enregistrer("TERRAIN", id, saisie));

    // Assert
    expect(rejetes).toEqual(attendu);
    expect(await statut(id)).toBe("ESSAI_PLANIFIE");
  });
});

describe("enregistrer : rôle, statut, existence", () => {
  it("rôle RH → ROLE_INTERDIT", async () => {
    // Arrange
    const id = await ficheEnEssai();

    // Act
    const code = await codeRejet(enregistrer("RH", id, { decision: false, explication: "x" }));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect(await lignes(id)).toHaveLength(0);
  });

  it.each(["APPEL_RH", "ENTRETIEN_FAIT"] as const)("depuis %s (pas d'essai) → TRANSITION_INVALIDE", async (depart) => {
    // Arrange
    const id = await insererCandidat(db, { statut: depart });

    // Act
    const code = await codeRejet(enregistrer("TERRAIN", id, { decision: false, explication: "x" }));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
  });

  it("déjà DEBRIEF_FAIT → DEJA_TRAITE, premier débrief conservé", async () => {
    // Arrange
    const id = await ficheEnEssai("cdi");
    await enregistrer("TERRAIN", id, { ...OUI, dateDebut: jourIso(10) });

    // Act
    const code = await codeRejet(enregistrer("TERRAIN", id, { decision: false, explication: "Second avis" }));

    // Assert
    expect(code).toBe("DEJA_TRAITE");
    expect((await lignes(id))[0].explication).toBe("Très bon essai");
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(enregistrer("TERRAIN", ID_INCONNU, { decision: false, explication: "x" }));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });

  it("double clic : un seul débrief, l'autre appel est DEJA_TRAITE", async () => {
    // Arrange
    const id = await ficheEnEssai("cdi");
    const saisie = { ...OUI, dateDebut: jourIso(10) };

    // Act
    const codes = await Promise.all([
      codeRejet(enregistrer("TERRAIN", id, saisie)),
      codeRejet(enregistrer("TERRAIN", id, saisie)),
    ]);

    // Assert
    expect(codes.filter((c) => c === "DEJA_TRAITE")).toHaveLength(1);
    expect(await lignes(id)).toHaveLength(1);
  });
});
