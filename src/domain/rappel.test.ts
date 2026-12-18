import { describe, expect, it } from "vitest";
import { etatRappel } from "./rappel";

const now = new Date("2027-01-04T14:00:00Z"); // 15:00 Paris
const base = { rappelEnvoyeAt: null, rappelEchecAt: null, now };

describe("etatRappel", () => {
  it.each([
    ["envoyé le jour même", { debut: new Date("2027-01-04T15:30:00Z"), rappelEnvoyeAt: new Date("2027-01-04T13:02:00Z") }, "ENVOYE", "Envoyé à 14:02"],
    ["envoyé un autre jour", { debut: new Date("2027-01-04T15:30:00Z"), rappelEnvoyeAt: new Date("2027-01-03T13:02:00Z") }, "ENVOYE", "Envoyé le 03/01/2027 14:02"],
    ["échec avant l'essai", { debut: new Date("2027-01-04T15:30:00Z"), rappelEchecAt: new Date("2027-01-04T13:55:00Z") }, "ECHEC", "Échec, nouvel essai au prochain passage"],
    ["fenêtre pas encore ouverte", { debut: new Date("2027-01-04T17:00:00Z") }, "PREVU", "Prévu vers 16:00"],
    ["fenêtre ouverte", { debut: new Date("2027-01-04T15:00:00Z") }, "PREVU", "Prévu au prochain passage (toutes les 5 min)"],
    ["essai commencé sans envoi", { debut: new Date("2027-01-04T13:00:00Z") }, "MANQUE", "Non envoyé : l'essai a déjà commencé"],
    ["essai commencé après échec", { debut: new Date("2027-01-04T13:00:00Z"), rappelEchecAt: new Date("2027-01-04T12:30:00Z") }, "MANQUE", "Non envoyé : l'essai a déjà commencé"],
  ] as const)("%s", (_nom, entree, type, libelle) => {
    // Act
    const etat = etatRappel({ ...base, ...entree });

    // Assert
    expect(etat).toEqual({ type, libelle });
  });
});
