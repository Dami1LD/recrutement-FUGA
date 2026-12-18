import { describe, expect, it } from "vitest";
import { codeErreur } from "./__fixtures__";
import { autoriserTransition, verifierRole } from "./permissions";
import type { Role } from "./types/role";
import type { Statut } from "./types/statut";

describe("autoriserTransition : rôle", () => {
  const permises: [Statut, Statut, Role][] = [
    ["APPEL_RH", "ENTRETIEN_FAIT", "TERRAIN"],
    ["APPEL_RH", "ESSAI_PLANIFIE", "TERRAIN"],
    ["ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "TERRAIN"],
    ["ESSAI_PLANIFIE", "DEBRIEF_FAIT", "TERRAIN"],
    ["DEBRIEF_FAIT", "VALIDE_RH", "RH"],
  ];
  it.each(permises)("%s → %s : autorisé pour %s", (de, vers, role) => {
    // Arrange : un couple valide et le bon rôle

    // Act
    const code = codeErreur(() => autoriserTransition(de, vers, role));

    // Assert
    expect(code).toBeNull();
  });

  const interdites: [Statut, Statut, Role][] = [
    ["APPEL_RH", "ESSAI_PLANIFIE", "RH"],
    ["ESSAI_PLANIFIE", "DEBRIEF_FAIT", "RH"],
    ["DEBRIEF_FAIT", "VALIDE_RH", "TERRAIN"],
  ];
  it.each(interdites)("%s → %s : interdit pour %s", (de, vers, role) => {
    // Arrange : un couple valide mais le mauvais rôle

    // Act
    const code = codeErreur(() => autoriserTransition(de, vers, role));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
  });
});

describe("autoriserTransition : refus", () => {
  const nonFinaux: Statut[] = ["APPEL_RH", "ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "DEBRIEF_FAIT"];
  it.each(nonFinaux)("REFUSE depuis %s : RH et Terrain", (de) => {
    // Arrange : un statut non final

    // Act
    const codes = (["RH", "TERRAIN"] as const).map((r) => codeErreur(() => autoriserTransition(de, "REFUSE", r)));

    // Assert
    expect(codes).toEqual([null, null]);
  });
});

describe("autoriserTransition : ordre des contrôles", () => {
  it("transition invalide l'emporte sur le rôle", () => {
    // Arrange : un saut interdit, avec n'importe quel rôle
    const roles: Role[] = ["RH", "TERRAIN"];

    // Act
    const codes = roles.map((r) => codeErreur(() => autoriserTransition("APPEL_RH", "VALIDE_RH", r)));

    // Assert
    expect(codes).toEqual(["TRANSITION_INVALIDE", "TRANSITION_INVALIDE"]);
  });
});

describe("verifierRole : création de fiche (→ APPEL_RH)", () => {
  it.each([
    ["RH", null],
    ["TERRAIN", "ROLE_INTERDIT"],
  ] as const)("rôle %s → %s", (role, attendu) => {
    // Arrange : la création place la fiche en APPEL_RH

    // Act
    const code = codeErreur(() => verifierRole("APPEL_RH", role));

    // Assert
    expect(code).toBe(attendu);
  });
});
