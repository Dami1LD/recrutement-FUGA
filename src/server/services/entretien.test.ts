import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../db/client";
import { appelsIa, candidats, entretiens, essais } from "../db/schema";
import {
  ID_INCONNU,
  RAPPORT,
  codeRejet,
  dansHeures,
  insererCandidat,
  insererEntretien,
  insererEssai,
  viderTables,
} from "../__fixtures__/db-test";
import { DomainError } from "@/domain/errors";
import * as llm from "../integrations/llm";
import { generer, obtenirGenerationsRestantes, obtenirRapport, transcrire, valider } from "./entretien";

vi.mock("../db/client", async () => ({ db: await (await import("../__fixtures__/db-test")).creerBaseDeTest() }));
vi.mock("../integrations/llm", () => ({ genererRapport: vi.fn(), transcrireAudio: vi.fn() }));

const genererRapport = vi.mocked(llm.genererRapport);
const transcrireAudio = vi.mocked(llm.transcrireAudio);
const TRANSCRIPTION = "Inès : toujours à l'heure, je fais deux ans en brigade. ".repeat(5);

const ESSAI = { debut: dansHeures(24), fin: dansHeures(29) };
const statut = async (id: string) => (await db.select().from(candidats).where(eq(candidats.id, id)))[0].statut;
const entretien = async (id: string) => (await db.select().from(entretiens).where(eq(entretiens.candidatId, id)))[0];
const lignesEssai = (id: string) => db.select().from(essais).where(eq(essais.candidatId, id));

beforeEach(async () => {
  await viderTables(db);
  genererRapport.mockReset();
  genererRapport.mockResolvedValue(RAPPORT);
  transcrireAudio.mockReset();
  transcrireAudio.mockResolvedValue("Recruteur : bonjour");
});

describe("obtenirRapport", () => {
  it("null sans entretien", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const rapport = await obtenirRapport(id);

    // Assert
    expect(rapport).toBeNull();
  });

  it("null si seul le rapport IA brut existe (rien de validé)", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { rapportIaBrut: RAPPORT, generations: 1 });

    // Act
    const rapport = await obtenirRapport(id);

    // Assert
    expect(rapport).toBeNull();
  });

  it("renvoie le rapport validé", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { rapport: RAPPORT });

    // Act
    const rapport = await obtenirRapport(id);

    // Assert
    expect(rapport).toEqual(RAPPORT);
  });
});

describe("valider", () => {
  it.each(["APPEL_RH", "ENTRETIEN_FAIT"] as const)("depuis %s : rapport, essai et statut ESSAI_PLANIFIE", async (depart) => {
    // Arrange
    const id = await insererCandidat(db, { statut: depart });

    // Act
    await valider("TERRAIN", id, RAPPORT, ESSAI);

    // Assert
    expect(await statut(id)).toBe("ESSAI_PLANIFIE");
    expect((await entretien(id)).rapport).toEqual(RAPPORT);
    const [essai] = await lignesEssai(id);
    expect(essai.debut.getTime()).toBe(ESSAI.debut.getTime());
    expect(essai.rappelEnvoyeAt).toBeNull();
  });

  it("conserve rapport_ia_brut et le compteur de générations", async () => {
    // Arrange
    const id = await insererCandidat(db);
    const brut = { ...RAPPORT, experience: { texte: "brut IA", citation: null } };
    await insererEntretien(db, id, { rapportIaBrut: brut, generations: 3, transcription: "texte" });

    // Act
    await valider("TERRAIN", id, RAPPORT, ESSAI);

    // Assert
    expect(await entretien(id)).toMatchObject({ rapportIaBrut: brut, generations: 3, transcription: "texte", rapport: RAPPORT });
  });

  it("depuis ENTRETIEN_FAIT : remplace le rapport existant", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ENTRETIEN_FAIT" });
    await insererEntretien(db, id, { rapport: { ...RAPPORT, points_forts: [] } });

    // Act
    await valider("TERRAIN", id, RAPPORT, ESSAI);

    // Assert
    expect((await entretien(id)).rapport).toEqual(RAPPORT);
  });

  it("rôle RH → ROLE_INTERDIT, rien n'est écrit", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const code = await codeRejet(valider("RH", id, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect(await statut(id)).toBe("APPEL_RH");
    expect(await entretien(id)).toBeUndefined();
    expect(await lignesEssai(id)).toHaveLength(0);
  });

  it("déjà ESSAI_PLANIFIE → DEJA_TRAITE, essai existant intact", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });
    const debut = dansHeures(5);
    await insererEssai(db, id, debut);

    // Act
    const code = await codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("DEJA_TRAITE");
    expect((await lignesEssai(id))[0].debut.getTime()).toBe(debut.getTime());
  });

  it.each(["DEBRIEF_FAIT", "VALIDE_RH", "REFUSE"] as const)("depuis %s → TRANSITION_INVALIDE", async (depart) => {
    // Arrange
    const id = await insererCandidat(db, { statut: depart });

    // Act
    const code = await codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
    expect(await statut(id)).toBe(depart);
  });

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(valider("TERRAIN", ID_INCONNU, RAPPORT, ESSAI));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });

  it("échec en base (fin = début) : transaction annulée, statut et rapport inchangés", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const echec = valider("TERRAIN", id, RAPPORT, { debut: ESSAI.debut, fin: ESSAI.debut });

    // Assert
    await expect(echec).rejects.toThrow();
    expect(await statut(id)).toBe("APPEL_RH");
    expect(await entretien(id)).toBeUndefined();
  });

  it("double clic : un seul essai créé, l'autre appel est DEJA_TRAITE", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const codes = await Promise.all([
      codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI)),
      codeRejet(valider("TERRAIN", id, RAPPORT, ESSAI)),
    ]);

    // Assert
    expect(codes.filter((c) => c === "DEJA_TRAITE")).toHaveLength(1);
    expect(await lignesEssai(id)).toHaveLength(1);
  });
});

describe("generer", () => {
  it("enregistre transcription et rapport_ia_brut, compte la génération, statut inchangé", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const resultat = await generer("TERRAIN", id, TRANSCRIPTION);

    // Assert
    expect(resultat).toMatchObject({ rapport: RAPPORT, restantes: 4 });
    expect(await entretien(id)).toMatchObject({ transcription: TRANSCRIPTION, rapportIaBrut: RAPPORT, generations: 1, rapport: null });
    expect(await statut(id)).toBe("APPEL_RH");
  });

  it("alerte sur la citation absente de la transcription, sans la stocker", async () => {
    // Arrange
    const id = await insererCandidat(db);
    const inventee = { ...RAPPORT, experience: { texte: "Brigade", citation: "deux ans en brigade" }, points_forts: [{ texte: "Ponctuel", citation: "phrase jamais prononcée" }] };
    genererRapport.mockResolvedValue(inventee);

    // Act
    const { alertes } = await generer("TERRAIN", id, TRANSCRIPTION);

    // Assert
    expect(alertes).toEqual([{ chemin: "points_forts.0", code: "CITATION_INTROUVABLE" }]);
    expect((await entretien(id)).rapportIaBrut).toEqual(inventee);
  });

  it("régénérer remplace la transcription et le brut, et incrémente le compteur", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { transcription: "ancienne", rapportIaBrut: RAPPORT, generations: 2 });

    // Act
    const { restantes } = await generer("TERRAIN", id, TRANSCRIPTION);

    // Assert
    expect(restantes).toBe(2);
    expect(await entretien(id)).toMatchObject({ transcription: TRANSCRIPTION, generations: 3 });
  });

  it("n'écrase pas le rapport humain déjà enregistré", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { rapport: RAPPORT, generations: 1 });

    // Act
    await generer("TERRAIN", id, TRANSCRIPTION);

    // Assert
    expect((await entretien(id)).rapport).toEqual(RAPPORT);
  });

  it("5 générations déjà faites → QUOTA_IA, l'IA n'est pas appelée", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { generations: 5 });

    // Act
    const code = await codeRejet(generer("TERRAIN", id, TRANSCRIPTION));

    // Assert
    expect(code).toBe("QUOTA_IA");
    expect(genererRapport).not.toHaveBeenCalled();
    expect((await entretien(id)).generations).toBe(5);
  });

  it("la 5e génération passe, la 6e est refusée", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { generations: 4 });

    // Act
    const cinquieme = await generer("TERRAIN", id, TRANSCRIPTION);
    const code = await codeRejet(generer("TERRAIN", id, TRANSCRIPTION));

    // Assert
    expect(cinquieme.restantes).toBe(0);
    expect(code).toBe("QUOTA_IA");
  });

  it("deux clics simultanés avec une seule génération restante : un seul passe", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await insererEntretien(db, id, { generations: 4 });

    // Act
    const codes = await Promise.all([codeRejet(generer("TERRAIN", id, TRANSCRIPTION)), codeRejet(generer("TERRAIN", id, TRANSCRIPTION))]);

    // Assert
    expect(codes.filter((c) => c === "QUOTA_IA")).toHaveLength(1);
    expect(genererRapport).toHaveBeenCalledTimes(1);
    expect((await entretien(id)).generations).toBe(5);
  });

  it("échec de l'IA : erreur relayée, génération rendue, pas de rapport brut", async () => {
    // Arrange
    const id = await insererCandidat(db);
    genererRapport.mockRejectedValue(new DomainError("IA_INDISPONIBLE", "IA indisponible"));

    // Act
    const code = await codeRejet(generer("TERRAIN", id, TRANSCRIPTION));

    // Assert
    expect(code).toBe("IA_INDISPONIBLE");
    expect(await entretien(id)).toMatchObject({ generations: 0, rapportIaBrut: null });
  });

  it("rate limit atteint → QUOTA_IA, l'IA n'est pas appelée et la génération du candidat est rendue", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await db.insert(appelsIa).values(Array.from({ length: 5 }, () => ({})));

    // Act
    const code = await codeRejet(generer("TERRAIN", id, TRANSCRIPTION));

    // Assert
    expect(code).toBe("QUOTA_IA");
    expect(genererRapport).not.toHaveBeenCalled();
    expect((await entretien(id)).generations).toBe(0);
  });

  it("un échec de l'IA reste compté dans le rate limit", async () => {
    // Arrange
    const id = await insererCandidat(db);
    genererRapport.mockRejectedValue(new DomainError("IA_INDISPONIBLE", "IA indisponible"));

    // Act
    await codeRejet(generer("TERRAIN", id, TRANSCRIPTION));

    // Assert
    expect(await db.select().from(appelsIa)).toHaveLength(1);
  });

  it("rôle RH → ROLE_INTERDIT, l'IA n'est pas appelée", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const code = await codeRejet(generer("RH", id, TRANSCRIPTION));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect(genererRapport).not.toHaveBeenCalled();
  });

  it.each(["ENTRETIEN_FAIT", "ESSAI_PLANIFIE", "DEBRIEF_FAIT", "VALIDE_RH", "REFUSE"] as const)(
    "depuis %s → TRANSITION_INVALIDE",
    async (depart) => {
      // Arrange
      const id = await insererCandidat(db, { statut: depart });

      // Act
      const code = await codeRejet(generer("TERRAIN", id, TRANSCRIPTION));

      // Assert
      expect(code).toBe("TRANSITION_INVALIDE");
      expect(genererRapport).not.toHaveBeenCalled();
    },
  );

  it("fiche inconnue → INTROUVABLE", async () => {
    // Arrange / Act
    const code = await codeRejet(generer("TERRAIN", ID_INCONNU, TRANSCRIPTION));

    // Assert
    expect(code).toBe("INTROUVABLE");
  });
});

describe("obtenirGenerationsRestantes", () => {
  it.each([
    ["sans entretien", null, 5],
    ["après 2 générations", 2, 3],
    ["quota atteint", 5, 0],
  ])("%s", async (_cas, generations, attendu) => {
    // Arrange
    const id = await insererCandidat(db);
    if (generations !== null) await insererEntretien(db, id, { generations });

    // Act
    const restantes = await obtenirGenerationsRestantes(id);

    // Assert
    expect(restantes).toBe(attendu);
  });
});

describe("transcrire", () => {
  const AUDIO = new Uint8Array([1]);
  const appelsIaComptes = async () => (await db.select().from(appelsIa)).length;

  it("transcrit, consomme un appel global et pas le quota du candidat", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const texte = await transcrire("TERRAIN", id, AUDIO, "audio/webm");

    // Assert
    expect(texte).toBe("Recruteur : bonjour");
    expect(await appelsIaComptes()).toBe(1);
    expect(await obtenirGenerationsRestantes(id)).toBe(5);
  });

  it("refuse le rôle RH sans appeler l'IA", async () => {
    // Arrange
    const id = await insererCandidat(db);

    // Act
    const code = await codeRejet(transcrire("RH", id, AUDIO, "audio/webm"));

    // Assert
    expect(code).toBe("ROLE_INTERDIT");
    expect(transcrireAudio).not.toHaveBeenCalled();
  });

  it("refuse hors statut APPEL_RH", async () => {
    // Arrange
    const id = await insererCandidat(db, { statut: "ESSAI_PLANIFIE" });

    // Act
    const code = await codeRejet(transcrire("TERRAIN", id, AUDIO, "audio/webm"));

    // Assert
    expect(code).toBe("TRANSITION_INVALIDE");
    expect(transcrireAudio).not.toHaveBeenCalled();
  });

  it("QUOTA_IA quand le plafond par minute est atteint", async () => {
    // Arrange
    const id = await insererCandidat(db);
    await db.insert(appelsIa).values(Array.from({ length: 5 }, () => ({})));

    // Act
    const code = await codeRejet(transcrire("TERRAIN", id, AUDIO, "audio/webm"));

    // Assert
    expect(code).toBe("QUOTA_IA");
    expect(transcrireAudio).not.toHaveBeenCalled();
  });
});
