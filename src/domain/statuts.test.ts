import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import { STATUTS_FINAUX, estFinal, verifierTransition, type Role, type Statut } from "./statuts";

const code = (f: () => void) => {
  try {
    f();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return null;
};

describe("transitions nominales", () => {
  const ok: [Statut, Statut, Role][] = [
    ["APPEL_RH", "ENTRETIEN_FAIT", "TERRAIN"],
    ["ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "TERRAIN"],
    ["APPEL_RH", "ESSAI_PLANIFIE", "TERRAIN"], // validerEntretien : atomique
    ["ESSAI_PLANIFIE", "DEBRIEF_FAIT", "TERRAIN"],
    ["DEBRIEF_FAIT", "VALIDE_RH", "RH"],
  ];
  it.each(ok)("%s → %s autorisé pour %s", (from, to, role) => {
    expect(code(() => verifierTransition(from, to, role))).toBeNull();
  });
});

describe("rôle", () => {
  const ko: [Statut, Statut, Role][] = [
    ["APPEL_RH", "ESSAI_PLANIFIE", "RH"],
    ["ESSAI_PLANIFIE", "DEBRIEF_FAIT", "RH"],
    ["DEBRIEF_FAIT", "VALIDE_RH", "TERRAIN"],
  ];
  it.each(ko)("%s → %s interdit pour %s", (from, to, role) => {
    expect(code(() => verifierTransition(from, to, role))).toBe("ROLE_INTERDIT");
  });
});

describe("refus", () => {
  const nonFinaux: Statut[] = ["APPEL_RH", "ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "DEBRIEF_FAIT"];
  it.each(nonFinaux)("REFUSE depuis %s : RH et Terrain", (from) => {
    expect(code(() => verifierTransition(from, "REFUSE", "RH"))).toBeNull();
    expect(code(() => verifierTransition(from, "REFUSE", "TERRAIN"))).toBeNull();
  });
  it.each(STATUTS_FINAUX)("rien ne sort de l'état final %s", (from) => {
    expect(code(() => verifierTransition(from, "REFUSE", "RH"))).toBe("TRANSITION_INVALIDE");
  });
});

describe("pas de retour arrière ni de saut", () => {
  const ko: [Statut, Statut][] = [
    ["ESSAI_PLANIFIE", "APPEL_RH"],
    ["DEBRIEF_FAIT", "ESSAI_PLANIFIE"],
    ["APPEL_RH", "DEBRIEF_FAIT"],
    ["APPEL_RH", "VALIDE_RH"],
    ["ESSAI_PLANIFIE", "VALIDE_RH"],
    ["APPEL_RH", "APPEL_RH"],
    ["VALIDE_RH", "APPEL_RH"],
  ];
  it.each(ko)("%s → %s invalide", (from, to) => {
    expect(code(() => verifierTransition(from, to, "RH"))).toBe("TRANSITION_INVALIDE");
    expect(code(() => verifierTransition(from, to, "TERRAIN"))).toBe("TRANSITION_INVALIDE");
  });
});

it("estFinal", () => {
  expect(estFinal("VALIDE_RH")).toBe(true);
  expect(estFinal("REFUSE")).toBe(true);
  expect(estFinal("DEBRIEF_FAIT")).toBe(false);
});
