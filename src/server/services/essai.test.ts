import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STATUTS } from "@/domain/types/statut";
import { db } from "../db/client";
import { essais } from "../db/schema";
import { ID_INCONNU, codeRejet, dansHeures, insererCandidat, insererEssai, viderTables } from "../__fixtures__/db-test";
import { modifier, obtenirEssai } from "./essai";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const NOUVEL_ESSAI = { debut: dansHeures(48), fin: dansHeures(53) };
const ligne = async (id: string) => (await db.select().from(essais).where(eq(essais.candidatId, id)))[0];

beforeEach(() => viderTables(db));

describe("obtenirEssai", () => {
  it("null sans essai planifié", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const essai = await obtenirEssai(id);

    // Assert
    expect(essai).toBeNull();
  });

  it("renvoie l'essai enregistré", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    const debut = dansHeures(24);
    await insererEssai(db, id, debut);

    // Act
    const essai = await obtenirEssai(id);

    // Assert
    expect(essai).toMatchObject({ candidatId: id, rappelEnvoyeAt: null });
    expect(essai?.debut.getTime()).toBe(debut.getTime());
  });
});

describe("modifier", () => {
  it("met à jour les horaires et remet le rappel à NULL", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(1), new Date());
    await db.update(essais).set({ rappelEchecAt: new Date() }).where(eq(essais.candidatId, id));

    // Act
    await modifier("TERRAIN", id, NOUVEL_ESSAI);

    // Assert
    const essai = await ligne(id);
    expect(essai.debut.getTime()).toBe(NOUVEL_ESSAI.debut.getTime());
    expect(essai.fin.getTime()).toBe(NOUVEL_ESSAI.fin.getTime());
    expect(essai.rappelEnvoyeAt).toBeNull();
    expect(essai.rappelEchecAt).toBeNull();
  });

  it("deux modifications successives sont acceptées", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id);

    // Act
    await modifier("TERRAIN", id, NOUVEL_ESSAI);
    await modifier("TERRAIN", id, { debut: dansHeures(72), fin: dansHeures(77) });

    // Assert
    expect((await ligne(id)).debut.getTime()).toBeGreaterThan(NOUVEL_ESSAI.debut.getTime());
  });

  it("rôle RH → ROLE_INTERDIT, essai inchangé", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    const debut = dansHeures(24);
    await insererEssai(db, id, debut);

    // Act
    const code = await codeRejet(modifier("RH", id, NOUVEL_ESSAI));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect((await ligne(id)).debut.getTime()).toBe(debut.getTime());
  });

  it.each(STATUTS.filter((s) => s !== "ESSAI_PLANIFIE"))("statut %s → TRANSITION_INVALIDE", async (statut) => {
    // Arrange
    const id = await insererCandidat(db, { statut });

    // Act
    const code = await codeRejet(modifier("TERRAIN", id, NOUVEL_ESSAI));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(modifier("TERRAIN", ID_INCONNU, NOUVEL_ESSAI));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });

  it("fin ≤ début : la contrainte CHECK de la base protège même sans Zod", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    const debut = dansHeures(24);
    await insererEssai(db, id, debut);

    // Act
    const echec = modifier("TERRAIN", id, { debut: NOUVEL_ESSAI.debut, fin: NOUVEL_ESSAI.debut });

    // Assert
    await expect(echec).rejects.toThrow();
    expect((await ligne(id)).debut.getTime()).toBe(debut.getTime());
  });
});
