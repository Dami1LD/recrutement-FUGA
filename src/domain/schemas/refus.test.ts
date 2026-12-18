import { describe, expect, it } from "vitest";
import { champsEnErreur } from "../__fixtures__";
import { refusSchema } from "./refus";

describe("refusSchema : motif obligatoire", () => {
  it.each([
    ["motif valide", { motif: "Profil non adapté" }, []],
    ["motif vide", { motif: "" }, ["motif"]],
    ["espaces seuls", { motif: "   " }, ["motif"]],
    ["motif absent", {}, ["motif"]],
    ["motif trop long", { motif: "x".repeat(501) }, ["motif"]],
  ])("%s", (_cas, input, attendu) => {
    // Arrange / Act
    const champs = champsEnErreur(refusSchema, input);

    // Assert
    expect(champs).toEqual(attendu);
  });
});
