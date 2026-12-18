import { z } from "zod";
import { verifierRole } from "@/domain/permissions";
import type { CandidatInput } from "@/domain/schemas/candidat";
import type { Role } from "@/domain/types/role";
import { upload } from "../integrations/storage";
import { log } from "../log";
import * as candidats from "../repositories/candidats";

export type { CandidatVue } from "../repositories/candidats";
export const { lister, listerRestaurants } = candidats;

/** null si l'identifiant est mal formé ou inconnu. */
export async function obtenir(id: string): Promise<candidats.CandidatVue | null> {
  if (!z.uuid().safeParse(id).success) return null;
  return candidats.obtenir(id);
}

/**
 * Crée la fiche (APPEL_RH) puis téléverse le CV. Si le téléversement échoue, la fiche reste
 * sans CV : `cvEnregistre` vaut false et l'interface propose de réessayer.
 */
export async function creer(role: Role, input: CandidatInput, cv: Uint8Array | null): Promise<{ id: string; cvEnregistre: boolean }> {
  verifierRole("APPEL_RH", role);
  const id = await candidats.inserer(input);

  if (!cv) return { id, cvEnregistre: true };
  try {
    const path = `${id}/${crypto.randomUUID()}.pdf`;
    await upload(path, cv);
    await candidats.definirCv(id, path);
    return { id, cvEnregistre: true };
  } catch (e) {
    log("cv_echec", { candidatId: id, erreur: String(e) });
    return { id, cvEnregistre: false };
  }
}
