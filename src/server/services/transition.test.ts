import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STATUTS, type Statut } from "@/domain/types/statut";
import { db } from "../db/client";
import { candidats } from "../db/schema";
import { ID_INCONNU, codeRejet, insererCandidat, viderTables } from "../__fixtures__/db-test";
import { statutDe, transitionner } from "./transition";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const fiche = async (id: string) => (await db.select().from(candidats).where(eq(candidats.id, id)))[0];
const transitionDansTx = (id: string, vers: Statut, role: "RH" | "TERRAIN", extra?: { motifRefus?: string }) =>
  db.transaction((tx) => transitionner(tx, id, vers, role, extra));

beforeEach(() => viderTables(db));

describe("statutDe", () => {
  it("renvoie le statut courant", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "DEBRIEF_FAIT" });

    // Act
    const statut = await db.transaction((tx) => statutDe(tx, id));

    // Assert
    expect(statut).toBe("DEBRIEF_FAIT");
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(db.transaction((tx) => statutDe(tx, ID_INCONNU)));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });
});

describe("transitionner", () => {
  it.each([
    ["APPEL_RH", "ESSAI_PLANIFIE", "TERRAIN"],
    ["ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "TERRAIN"],
    ["ESSAI_PLANIFIE", "DEBRIEF_FAIT", "TERRAIN"],
    ["DEBRIEF_FAIT", "VALIDE_RH", "RH"],
    ["APPEL_RH", "REFUSE", "RH"],
    ["DEBRIEF_FAIT", "REFUSE", "TERRAIN"],
  ] as const)("%s → %s par %s : statut mis à jour", async (de, vers, role) => {
    // Arrange
    const id = await insererCandidat(db, { statut: de });

    // Act
    await transitionDansTx(id, vers, role);

    // Assert
    expect((await fiche(id)).statut).toBe(vers);
  });

  it("met à jour updated_at", async () => {
    // Arrange
    const id = await insererCandidat(db);
    const avant = (await fiche(id)).updatedAt;

    // Act
    await transitionDansTx(id, "REFUSE", "RH");

    // Assert
    expect((await fiche(id)).updatedAt.getTime()).toBeGreaterThanOrEqual(avant.getTime());
  });

  it("écrit les colonnes `extra` dans le même UPDATE", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    await transitionDansTx(id, "REFUSE", "TERRAIN", { motifRefus: "Profil inadapté" });

    // Assert
    expect(await fiche(id)).toMatchObject({ statut: "REFUSE", motifRefus: "Profil inadapté" });
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(transitionDansTx(ID_INCONNU, "REFUSE", "RH"));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });

  it.each(STATUTS)("déjà en %s → DEJA_TRAITE, statut inchangé", async (statut) => {
    // Arrange
    const id = await insererCandidat(db, { statut });

    // Act
    const code = await codeRejet(transitionDansTx(id, statut, "RH"));

    // Assert
    expect(code).toBe("DEJA_TRAITE");
    expect((await fiche(id)).statut).toBe(statut);
  });

  it.each([
    ["APPEL_RH", "VALIDE_RH"],
    ["APPEL_RH", "DEBRIEF_FAIT"],
    ["ESSAI_PLANIFIE", "APPEL_RH"],
    ["VALIDE_RH", "REFUSE"],
    ["REFUSE", "APPEL_RH"],
  ] as const)("%s → %s hors graphe → TRANSITION_INVALIDE", async (de, vers) => {
    // Arrange
    const id = await insererCandidat(db, { statut: de });

    // Act
    const code = await codeRejet(transitionDansTx(id, vers, "RH"));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
    expect((await fiche(id)).statut).toBe(de);
  });

  it.each([
    ["APPEL_RH", "ESSAI_PLANIFIE", "RH"],
    ["DEBRIEF_FAIT", "VALIDE_RH", "TERRAIN"],
  ] as const)("%s → %s par %s → ROLE_INTERDIT, statut inchangé", async (de, vers, role) => {
    // Arrange
    const id = await insererCandidat(db, { statut: de });

    // Act
    const code = await codeRejet(transitionDansTx(id, vers, role));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect((await fiche(id)).statut).toBe(de);
  });

  it("double clic : un appel passe, l'autre est DEJA_TRAITE", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });

    // Act
    const codes = await Promise.all([
      codeRejet(transitionDansTx(id, "DEBRIEF_FAIT", "TERRAIN")),
      codeRejet(transitionDansTx(id, "DEBRIEF_FAIT", "TERRAIN")),
    ]);

    // Assert
    expect(codes.filter((c) => c === null)).toHaveLength(1);
    expect(codes.filter((c) => c === "DEJA_TRAITE")).toHaveLength(1);
  });

  it("une erreur après la transition annule le changement de statut", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const echec = db.transaction(async (tx) => {
      await transitionner(tx, id, "REFUSE", "RH");
      throw new Error("effet en échec");
    });

    // Assert
    await expect(echec).rejects.toThrow("effet en échec");
    expect((await fiche(id)).statut).toBe("APPEL_RH");
  });
});
