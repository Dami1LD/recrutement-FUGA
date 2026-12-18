import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES } from "@/domain/types/role";
import { STATUTS, STATUTS_FINAUX } from "@/domain/types/statut";
import { db } from "../db/client";
import { candidats } from "../db/schema";
import { ID_INCONNU, codeRejet, insererCandidat, viderTables } from "../__fixtures__/db-test";
import { refuser } from "./refus";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const fiche = async (id: string) => (await db.select().from(candidats).where(eq(candidats.id, id)))[0];
const NON_FINAUX = STATUTS.filter((s) => !(STATUTS_FINAUX as readonly string[]).includes(s));

beforeEach(() => viderTables(db));

describe("refuser", () => {
  const cas = NON_FINAUX.flatMap((statut) => ROLES.map((role) => [statut, role] as const));

  it.each(cas)("depuis %s par %s : REFUSE avec le motif", async (statut, role) => {
    // Arrange
    const id = await insererCandidat(db, { statut });

    // Act
    await refuser(role, id, "Profil inadapté");

    // Assert
    expect(await fiche(id)).toMatchObject({ statut: "REFUSE", motifRefus: "Profil inadapté" });
  });

  it("VALIDE_RH est final → TRANSITION_INVALIDE, fiche inchangée", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "VALIDE_RH" });

    // Act
    const code = await codeRejet(refuser("RH", id, "Trop tard"));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
    expect(await fiche(id)).toMatchObject({ statut: "VALIDE_RH", motifRefus: null });
  });

  it("déjà REFUSE → DEJA_TRAITE, le premier motif est conservé", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await refuser("RH", id, "Premier motif");

    // Act
    const code = await codeRejet(refuser("TERRAIN", id, "Second motif"));

    // Assert
    expect(code).toBe("DEJA_TRAITE");
    expect((await fiche(id)).motifRefus).toBe("Premier motif");
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(refuser("RH", ID_INCONNU, "x"));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });
});
