import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/server/services/rappels", () => ({ envoyerDus: vi.fn().mockResolvedValue({ envoyes: 1, echecs: 0 }) }));

const requete = (authorization?: string) => new Request("http://x/api/cron/reminders", { headers: authorization ? { authorization } : {} });

beforeEach(() => vi.stubEnv("CRON_SECRET", "s3cret"));
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/cron/reminders", () => {
  it("200 avec le bilan quand le Bearer est bon", async () => {
    // Act
    const reponse = await GET(requete("Bearer s3cret"));

    // Assert
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ envoyes: 1, echecs: 0 });
  });

  it.each([["sans en-tête", undefined], ["mauvais secret", "Bearer nope"]])("401 : %s", async (_nom, auth) => {
    // Act
    const reponse = await GET(requete(auth));

    // Assert
    expect(reponse.status).toBe(401);
  });

  it("401 si CRON_SECRET n'est pas défini, même avec un Bearer vide", async () => {
    // Arrange
    vi.stubEnv("CRON_SECRET", "");

    // Act
    const reponse = await GET(requete("Bearer "));

    // Assert
    expect(reponse.status).toBe(401);
  });
});
