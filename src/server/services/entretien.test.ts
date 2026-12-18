import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../db/client";
import { candidats, entretiens, essais } from "../db/schema";
import {
  ID_INCONNU,
  RAPPORT,
  codeRejet,
  dansHeures,
  insererCandidat,
  insererEntretien,
  insererEssai,
  viderTables,
} from "../__fixtures__/db-test";
import { obtenirRapport, valider } from "./entretien";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const ESSAI = { debut: dansHeures(24), fin: dansHeures(29) };
const statut = async (id: string) => (await db.select().from(candidats).where(eq(candidats.id, id)))[0].statut;
const entretien = async (id: string) => (await db.select().from(entretiens).where(eq(entretiens.candidatId, id)))[0];
const lignesEssai = (id: string) => db.select().from(essais).where(eq(essais.candidatId, id));

beforeEach(() => viderTables(db));

describe("obtenirRapport", () => {
  it("null sans entretien", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const rapport = await obtenirRapport(id);

    // Assert
    expect(rapport).toBeNull();
  });

  it("null si seul le rapport IA brut existe (rien de validé)", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { rapportIaBrut: RAPPORT, generations: 1 });

    // Act
    const rapport = await obtenirRapport(id);

    // Assert
    expect(rapport).toBeNull();
  });

  it("renvoie le rapport validé", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { rapport: RAPPORT });

    // Act
    const rapport = await obtenirRapport(id);

    // Assert
    expect(rapport).toEqual(RAPPORT);
  });
});

describe("valider", () => {
  it.each(["APPEL_RH", "ENTRETIEN_FAIT"] as const)("depuis %s : rapport, essai et statut ESSAI_PLANIFIE", async (depart) => {
    // Arrange
    const id = await insererCandidat(db, { statut: depart });

    // Act
    await valider("TERRAIN", id, RAPPORT, ESSAI);

    // Assert
    expect(await statut(id)).toBe("ESSAI_PLANIFIE");
    expect((await entretien(id)).rapport).toEqual(RAPPORT);
    const [essai] = await lignesEssai(id);
    expect(essai.debut.getTime()).toBe(ESSAI.debut.getTime());
    expect(essai.rappelEnvoyeAt).toBeNull();
  });

  it("conserve rapport_ia_brut et le compteur de générations", async () => {
    // Arrange
    const id = await insererCandidat(db);
    const brut = { ...RAPPORT, experience: { texte: "brut IA", citation: null } };
    await insererEntretien(db, id, { rapportIaBrut: brut, generations: 3, transcription: "texte" });

    // Act
    await valider("TERRAIN", id, RAPPORT, ESSAI);

    // Assert
    expect(await entretien(id)).toMatchObject({ rapportIaBrut: brut, generations: 3, transcription: "texte", rapport: RAPPORT });
  });

  it("depuis ENTRETIEN_FAIT : remplace le rapport existant", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ENTRETIEN_FAIT" });
    await insererEntretien(db, id, { rapport: { ...RAPPORT, points_forts: [] } });

    // Act
    await valider("TERRAIN", id, RAPPORT, ESSAI);

    // Assert
    expect((await entretien(id)).rapport).toEqual(RAPPORT);
  });

  it("rôle RH → ROLE_INTERDIT, rien n'est écrit", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const code = await codeRejet(valider("RH", id, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect(await statut(id)).toBe("APPEL_RH");
    expect(await entretien(id)).toBeUndefined();
    expect(await lignesEssai(id)).toHaveLength(0);
  });

  it("déjà ESSAI_PLANIFIE → DEJA_TRAITE, essai existant intact", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    const debut = dansHeures(5);
    await insererEssai(db, id, debut);

    // Act
    const code = await codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("DEJA_TRAITE");
    expect((await lignesEssai(id))[0].debut.getTime()).toBe(debut.getTime());
  });

  it.each(["DEBRIEF_FAIT", "VALIDE_RH", "REFUSE"] as const)("depuis %s → TRANSITION_INVALIDE", async (depart) => {
    // Arrange
    const id = await insererCandidat(db, { statut: depart });

    // Act
    const code = await codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
    expect(await statut(id)).toBe(depart);
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(valider("TERRAIN", ID_INCONNU, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });

  it("échec en base (fin = début) : transaction annulée, statut et rapport inchangés", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const echec = valider("TERRAIN", id, RAPPORT, { debut: ESSAI.debut, fin: ESSAI.debut });

    // Assert
    await expect(echec).rejects.toThrow();
    expect(await statut(id)).toBe("APPEL_RH");
    expect(await entretien(id)).toBeUndefined();
  });

  it("double clic : un seul essai créé, l'autre appel est DEJA_TRAITE", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const codes = await Promise.all([
      codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI)),
      codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI)),
    ]);

    // Assert
    expect(codes.filter((c) => c === "DEJA_TRAITE")).toHaveLength(1);
    expect(await lignesEssai(id)).toHaveLength(1);
  });
});
