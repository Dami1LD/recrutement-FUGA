import { beforeEach, describe, expect, it, vi } from "vitest";
import { codeRejet, viderTables } from "../__fixtures__/db-test";
import { db } from "../db/client";
import { appelsIa } from "../db/schema";
import { consommerAppelIa } from "./limite-ia";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const ilYa = (ms: number) => new Date(Date.now() - ms);
const inserer = (n: number, createdAt: Date) => db.insert(appelsIa).values(Array.from({ length: n }, () => ({ createdAt })));
const total = async () => (await db.select().from(appelsIa)).length;

beforeEach(async () => {
  await viderTables(db);
});

describe("consommerAppelIa", () => {
  it("5 appels dans la minute passent, le 6e est refusé et n'est pas compté", async () => {
    // Arrange
    await inserer(4, ilYa(10_000));

    // Act
    const cinquieme = await codeRejet(consommerAppelIa());
    const sixieme = await codeRejet(consommerAppelIa());

    // Assert
    expect(cinquieme).toBeNull();
    expect(sixieme).toBe("QUOTA_IA");
    expect(await total()).toBe(5);
  });

  it("les appels de plus d'une minute ne comptent pas dans la limite par minute", async () => {
    // Arrange
    await inserer(5, ilYa(2 * MINUTE));

    // Act
    const code = await codeRejet(consommerAppelIa());

    // Assert
    expect(code).toBeNull();
  });

  it("20 appels sur la journée : le suivant est refusé même hors de la dernière minute", async () => {
    // Arrange
    await inserer(20, ilYa(3 * HEURE));

    // Act
    const code = await codeRejet(consommerAppelIa());

    // Assert
    expect(code).toBe("QUOTA_IA");
    expect(await total()).toBe(20);
  });

  it("les appels de plus de 24 h sont oubliés", async () => {
    // Arrange
    await inserer(20, ilYa(25 * HEURE));

    // Act
    const code = await codeRejet(consommerAppelIa());

    // Assert
    expect(code).toBeNull();
    expect(await total()).toBe(1);
  });

  it("10 appels simultanés avec 3 places restantes : 3 passent", async () => {
    // Arrange
    await inserer(2, ilYa(5_000));

    // Act
    const codes = await Promise.all(Array.from({ length: 10 }, () => codeRejet(consommerAppelIa())));

    // Assert
    expect(codes.filter((c) => c === null)).toHaveLength(3);
    expect(await total()).toBe(5);
  });
});
