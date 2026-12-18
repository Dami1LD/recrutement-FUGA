import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { codeRejet } from "../__fixtures__/db-test";
import { poster } from "./slack";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("SLACK_WEBHOOK_URL", "https://hooks.slack.test/x");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("poster", () => {
  it("POST le texte en JSON avec un timeout", async () => {
    // Arrange
    fetchMock.mockResolvedValue(new Response("ok"));

    // Act
    await poster("salut");

    // Assert
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://hooks.slack.test/x");
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ text: "salut" }) });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("SLACK_INDISPONIBLE si le webhook n'est pas configuré", async () => {
    // Arrange
    vi.stubEnv("SLACK_WEBHOOK_URL", "");

    // Act
    const code = await codeRejet(poster("x"));

    // Assert
    expect(code).toBe("SLACK_INDISPONIBLE");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("n'expose jamais l'URL du webhook dans l'erreur", async () => {
    // Arrange
    fetchMock.mockRejectedValue(new TypeError("Failed to parse URL from https://hooks.slack.test/x"));

    // Act
    const erreur = await poster("x").catch((e: unknown) => e);

    // Assert
    expect(String(erreur)).not.toContain("hooks.slack.test");
  });

  it.each([
    ["réponse 500", () => fetchMock.mockResolvedValue(new Response("no", { status: 500 }))],
    ["erreur réseau", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
  ])("SLACK_INDISPONIBLE sur %s", async (_nom, preparer) => {
    // Arrange
    preparer();

    // Act
    const code = await codeRejet(poster("x"));

    // Assert
    expect(code).toBe("SLACK_INDISPONIBLE");
  });
});
