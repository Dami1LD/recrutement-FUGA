import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DomainError } from "@/domain/errors";
import { db } from "../db/client";
import { essais } from "../db/schema";
import { ID_INCONNU, codeRejet, dansHeures, insererCandidat, insererEssai, viderTables } from "../__fixtures__/db-test";
import * as slack from "../integrations/slack";
import { envoyer, envoyerDus } from "./rappels";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));
vi.mock("../integrations/slack", () => ({ poster: vi.fn() }));
vi.mock("../log", () => ({ log: vi.fn() }));

const poster = vi.mocked(slack.poster);
const ligne = async (id: string) => (await db.select().from(essais).where(eq(essais.candidatId, id)))[0];
const rappelDe = async (id: string): Promise<Date | null> => (await ligne(id)).rappelEnvoyeAt;

beforeEach(async () => {
  await viderTables(db);
  poster.mockReset();
  poster.mockResolvedValue();
});

describe("envoyerDus", () => {
  it("envoie le rappel d'un essai dans 90 min et l'horodate", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(1.5));

    // Act
    const bilan = await envoyerDus();

    // Assert
    expect(bilan).toEqual({ envoyes: 1, echecs: 0 });
    expect(poster).toHaveBeenCalledWith(expect.stringContaining("Essai dans 1h30"));
    expect(await rappelDe(id)).not.toBeNull();
  });

  it("n'envoie pas deux fois", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(1));

    // Act
    await envoyerDus();
    const bilan = await envoyerDus();

    // Assert
    expect(bilan).toEqual({ envoyes: 0, echecs: 0 });
    expect(poster).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["trop loin (3 h)", () => dansHeures(3), "ESSAI_PLANIFIE"],
    ["déjà commencé", () => dansHeures(-1), "ESSAI_PLANIFIE"],
    ["candidat refusé", () => dansHeures(1), "REFUSE"],
  ] as const)("ignore un essai %s", async (_nom, debut, statut) => {
    // Arrange
    const id = await insererCandidat(db, { statut });
    await insererEssai(db, id, debut());

    // Act
    const bilan = await envoyerDus();

    // Assert
    expect(bilan).toEqual({ envoyes: 0, echecs: 0 });
    expect(poster).not.toHaveBeenCalled();
    expect(await rappelDe(id)).toBeNull();
  });

  it("échec Slack : réservation libérée, le passage suivant réessaie", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(1));
    poster.mockRejectedValueOnce(new DomainError("SLACK_INDISPONIBLE", "down"));

    // Act
    const premier = await envoyerDus();
    const rappelApresEchec = await rappelDe(id);
    const second = await envoyerDus();

    // Assert
    expect(premier).toEqual({ envoyes: 0, echecs: 1 });
    expect(rappelApresEchec).toBeNull();
    expect(second).toEqual({ envoyes: 1, echecs: 0 });
    expect((await ligne(id)).rappelEchecAt).toBeNull();
  });

  it("un échec n'empêche pas les autres envois", async () => {
    // Arrange
    for (const h of [1, 1.5]) await insererEssai(db, await insererCandidat(db, { statut: "ESSAI_PLANIFIE" }), dansHeures(h));
    poster.mockRejectedValueOnce(new Error("boom"));

    // Act
    const bilan = await envoyerDus();

    // Assert
    expect(bilan).toEqual({ envoyes: 1, echecs: 1 });
  });
});

describe("envoyer (démo)", () => {
  it("envoie hors fenêtre, même si un rappel est déjà parti, et horodate", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(48), dansHeures(-1));

    // Act
    await envoyer(id);

    // Assert
    expect(poster).toHaveBeenCalledWith(expect.stringContaining("Essai dans 48h"));
    expect((await rappelDe(id))!.getTime()).toBeGreaterThan(Date.now() - 5_000);
  });

  it("essai déjà commencé : « en cours »", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(-1));

    // Act
    await envoyer(id);

    // Assert
    expect(poster).toHaveBeenCalledWith(expect.stringContaining("Essai en cours"));
  });

  it("échec Slack : l'erreur remonte et rien n'est horodaté", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    await insererEssai(db, id, dansHeures(1));
    poster.mockRejectedValue(new DomainError("SLACK_INDISPONIBLE", "down"));

    // Act
    const code = await codeRejet(envoyer(id));

    // Assert
    expect(code).toBe("SLACK_INDISPONIBLE");
    expect(await rappelDe(id)).toBeNull();
    expect((await ligne(id)).rappelEchecAt).not.toBeNull();
  });

  it.each([
    ["id inconnu", async () => ID_INCONNU],
    ["candidat sans essai planifié", () => insererCandidat(db, { statut: "APPEL_RH" })],
  ])("INTROUVABLE : %s", async (_nom, creer) => {
    // Arrange
    const id = await creer();

    // Act
    const code = await codeRejet(envoyer(id));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });
});
