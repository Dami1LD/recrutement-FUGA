import { describe, expect, it } from "vitest";
import { DomainError, champsDepuisZod } from "./errors";

describe("champsDepuisZod", () => {
  it("un message par champ (le premier), clé = premier segment du chemin", () => {
    // Arrange
    const issues = [
      { path: ["email"], message: "E-mail invalide" },
      { path: ["email"], message: "Autre message" },
      { path: ["experience", "texte"], message: "Obligatoire" },
    ];

    // Act
    const champs = champsDepuisZod(issues);

    // Assert
    expect(champs).toEqual({ email: "E-mail invalide", experience: "Obligatoire" });
  });

  it("erreur sans chemin : clé « _ »", () => {
    // Arrange
    const issues = [{ path: [], message: "Formulaire invalide" }];

    // Act
    const champs = champsDepuisZod(issues);

    // Assert
    expect(champs).toEqual({ _: "Formulaire invalide" });
  });

  it("aucune erreur : objet vide", () => {
    // Arrange : pas d'issues

    // Act
    const champs = champsDepuisZod([]);

    // Assert
    expect(champs).toEqual({});
  });
});

describe("DomainError", () => {
  it("transporte code, message et champs", () => {
    // Arrange
    const champs = { cv: "Le CV doit être un fichier PDF" };

    // Act
    const erreur = new DomainError("VALIDATION", "Formulaire invalide", champs);

    // Assert
    expect([erreur.code, erreur.message, erreur.fields]).toEqual(["VALIDATION", "Formulaire invalide", champs]);
  });
});
