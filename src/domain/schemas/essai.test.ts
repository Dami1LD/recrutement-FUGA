import { describe, expect, it } from "vitest";
import { MAINTENANT, champsEnErreur } from "../__fixtures__";
import { essaiSchema } from "./essai";

const d = (s: string) => new Date(s);
const debut = d("2027-01-04T17:00:00Z");
const fin = d("2027-01-04T22:00:00Z");

describe("essaiSchema : début futur, fin > début", () => {
  it.each([
    ["valide", { debut, fin }, []],
    ["début dans le passé", { debut: d("2026-12-31T17:00:00Z"), fin }, ["debut"]],
    ["début = maintenant", { debut: MAINTENANT, fin }, ["debut"]],
    ["fin = début", { debut, fin: debut }, ["fin"]],
    ["fin avant début", { debut, fin: d("2027-01-04T16:00:00Z") }, ["fin"]],
    ["date invalide", { debut: new Date("nope"), fin }, ["debut"]],
  ])("%s", (_cas, input, attendu) => {
    // Arrange
    const schema = essaiSchema(MAINTENANT);

    // Act
    const champs = champsEnErreur(schema, input);

    // Assert
    expect(champs).toEqual(attendu);
  });
});
