import { beforeEach, describe, expect, it, vi } from "vitest";
import { ping } from "../integrations/storage";
import { pingBase } from "../repositories/sante";
import { verifier } from "./sante";

vi.mock("../repositories/sante", () => ({ pingBase: vi.fn() }));
vi.mock("../integrations/storage", () => ({ ping: vi.fn() }));

beforeEach(() => {
  vi.mocked(pingBase).mockReset().mockResolvedValue();
  vi.mocked(ping).mockReset().mockResolvedValue();
});

describe("verifier", () => {
  it("ok quand la base et le stockage répondent", async () => {
    // Act
    const sante = await verifier();

    // Assert
    expect(sante).toMatchObject({ ok: true, db: { ok: true }, storage: { ok: true } });
  });

  it("ko avec le message d'erreur de la dépendance en panne, l'autre reste ok", async () => {
    // Arrange
    vi.mocked(pingBase).mockRejectedValue(new Error("connexion refusée"));

    // Act
    const sante = await verifier();

    // Assert
    expect(sante.ok).toBe(false);
    expect(sante.db).toMatchObject({ ok: false, erreur: "connexion refusée" });
    expect(sante.storage.ok).toBe(true);
  });

  it("une dépendance qui ne répond pas devient un échec au bout de 8 s", async () => {
    // Arrange
    vi.useFakeTimers();
    vi.mocked(pingBase).mockReturnValue(new Promise(() => {}));

    // Act
    const attente = verifier();
    await vi.advanceTimersByTimeAsync(8_000);
    const sante = await attente;
    vi.useRealTimers();

    // Assert
    expect(sante.db).toMatchObject({ ok: false, erreur: "pas de réponse après 8 s" });
  });
});
