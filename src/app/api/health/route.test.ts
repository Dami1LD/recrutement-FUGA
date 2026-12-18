import { describe, expect, it, vi } from "vitest";
import { verifier } from "@/server/services/sante";
import { GET } from "./route";

vi.mock("@/server/services/sante", () => ({ verifier: vi.fn() }));

const dependance = { ok: true, ms: 12 };

describe("GET /api/health", () => {
  it.each([
    ["200 si tout répond", true, 200],
    ["503 sinon", false, 503],
  ])("%s", async (_nom, ok, statut) => {
    // Arrange
    vi.mocked(verifier).mockResolvedValue({ ok, region: "cdg1", db: dependance, storage: dependance });

    // Act
    const reponse = await GET();

    // Assert
    expect(reponse.status).toBe(statut);
    expect((await reponse.json()).region).toBe("cdg1");
  });
});
