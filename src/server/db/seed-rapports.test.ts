import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verifier } from "@/domain/citations";
import { RAPPORT_IA_INES, RAPPORT_VALIDE_INES } from "./seed-rapports";

const transcription = readFileSync(join(process.cwd(), "fixtures", "transcriptions", "01-ines-commis-cuisine.txt"), "utf8");

describe("rapports du seed", () => {
  it.each([
    ["sortie IA", RAPPORT_IA_INES],
    ["rapport validé", RAPPORT_VALIDE_INES],
  ])("%s : toutes les citations sont dans la transcription", (_nom, rapport) => {
    // Act
    const alertes = verifier(rapport, transcription);

    // Assert
    expect(alertes).toEqual([]);
  });
});
