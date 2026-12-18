import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CandidatInput } from "@/domain/schemas/candidat";
import { db } from "../db/client";
import { candidats } from "../db/schema";
import { upload } from "../integrations/storage";
import { ID_INCONNU, codeRejet, insererCandidat, insererRestaurant, viderTables } from "../__fixtures__/db-test";
import { creer, lister, listerRestaurants, obtenir } from "./candidats";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));
vi.mock("../integrations/storage", () => ({ upload: vi.fn() }));
vi.mock("../log", () => ({ log: vi.fn() }));

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

const entree = (restaurantId: string, surcharge: Partial<CandidatInput> = {}): CandidatInput => ({
  prenom: "Inès",
  nom: "Martin",
  email: "ines@example.com",
  telephone: "0601020304",
  restaurantId,
  poste: "cuisine",
  intitule: "Commis de cuisine",
  contrat: "cdd",
  ...surcharge,
});
const toutes = () => db.select().from(candidats);

beforeEach(async () => {
  await viderTables(db);
  vi.mocked(upload).mockReset();
});

describe("listerRestaurants", () => {
  it("vide sans restaurant", async () => {
    // Arrange / Act
    const restaurants = await listerRestaurants();

    // Assert
    expect(restaurants).toEqual([]);
  });

  it("trié par nom", async () => {
    // Arrange
    await insererRestaurant(db, "FUGA Oberkampf");
    await insererRestaurant(db, "FUGA Bastille");

    // Act
    const restaurants = await listerRestaurants();

    // Assert
    expect(restaurants.map((r) => r.nom)).toEqual(["FUGA Bastille", "FUGA Oberkampf"]);
  });
});

describe("lister et obtenir", () => {
  it("lister : plus récent d'abord, avec le nom du restaurant", async () => {
    // Arrange
    const restaurantId = await insererRestaurant(db, "FUGA Bastille");
    const ancien = await insererCandidat(db, { restaurantId });
    await db
      .update(candidats)
      .set({ createdAt: new Date(Date.now() - 86_400_000) })
      .where(eq(candidats.id, ancien));
    const recent = await insererCandidat(db, { restaurantId });

    // Act
    const liste = await lister();

    // Assert
    expect(liste.map((c) => c.id)).toEqual([recent, ancien]);
    expect(liste[0].restaurant).toBe("FUGA Bastille");
  });

  it("lister : vide sans candidat", async () => {
    // Arrange / Act
    const liste = await lister();

    // Assert
    expect(liste).toEqual([]);
  });

  it("obtenir : renvoie la fiche avec son restaurant", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ENTRETIEN_FAIT" });

    // Act
    const c = await obtenir(id);

    // Assert
    expect(c).toMatchObject({ id, statut: "ENTRETIEN_FAIT", restaurant: "FUGA Bastille", prenom: "Inès" });
  });

  it.each([
    ["identifiant mal formé", "pas-un-uuid"],
    ["chaîne vide", ""],
    ["identifiant inconnu", ID_INCONNU],
  ])("obtenir : %s → null", async (_cas, id) => {
    // Arrange
    await insererCandidat(db);

    // Act
    const c = await obtenir(id);

    // Assert
    expect(c).toBeNull();
  });
});

describe("creer", () => {
  it("sans CV : fiche en APPEL_RH, aucun téléversement", async () => {
    // Arrange
    const restaurantId = await insererRestaurant(db);

    // Act
    const r = await creer("RH", entree(restaurantId), null);

    // Assert
    expect(r.cvEnregistre).toBe(true);
    expect(upload).not.toHaveBeenCalled();
    expect((await toutes())[0]).toMatchObject({ id: r.id, statut: "APPEL_RH", cvPath: null, nom: "Martin" });
  });

  it("avec CV : téléversé sous {id}/{uuid}.pdf et chemin enregistré", async () => {
    // Arrange
    const restaurantId = await insererRestaurant(db);

    // Act
    const r = await creer("RH", entree(restaurantId), PDF);

    // Assert
    const [{ cvPath }] = await toutes();
    expect(cvPath).toMatch(new RegExp(`^${r.id}/[0-9a-f-]{36}\\.pdf$`));
    expect(upload).toHaveBeenCalledWith(cvPath, PDF);
    expect(r.cvEnregistre).toBe(true);
  });

  it("téléversement en échec : la fiche existe sans CV, cvEnregistre = false", async () => {
    // Arrange
    const restaurantId = await insererRestaurant(db);
    vi.mocked(upload).mockRejectedValue(new Error("storage down"));

    // Act
    const r = await creer("RH", entree(restaurantId), PDF);

    // Assert
    expect(r.cvEnregistre).toBe(false);
    expect(await toutes()).toHaveLength(1);
    expect((await toutes())[0].cvPath).toBeNull();
  });

  it.each([
    ["chaîne vide", "", null],
    ["texte", "À rappeler", "À rappeler"],
    ["absentes", undefined, null],
  ])("notes %s → %j en base", async (_cas, notes, attendu) => {
    // Arrange
    const restaurantId = await insererRestaurant(db);

    // Act
    await creer("RH", entree(restaurantId, { notes }), null);

    // Assert
    expect((await toutes())[0].notes).toBe(attendu);
  });

  it("rôle TERRAIN → ROLE_INTERDIT, aucune fiche ni téléversement", async () => {
    // Arrange
    const restaurantId = await insererRestaurant(db);

    // Act
    const code = await codeRejet(creer("TERRAIN", entree(restaurantId), PDF));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect(await toutes()).toHaveLength(0);
    expect(upload).not.toHaveBeenCalled();
  });

  it("restaurant inconnu : la clé étrangère rejette l'insertion", async () => {
    // Arrange

    // Act
    const echec = creer("RH", entree(ID_INCONNU), null);

    // Assert
    await expect(echec).rejects.toThrow();
    expect(await toutes()).toHaveLength(0);
  });
});
