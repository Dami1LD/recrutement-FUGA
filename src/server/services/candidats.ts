import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { verifierRole } from "@/domain/permissions";
import type { CandidatInput } from "@/domain/schemas/candidat";
import type { Role } from "@/domain/types/role";
import { db } from "../db/client";
import { candidats, restaurants } from "../db/schema";
import { upload } from "../integrations/storage";
import { log } from "../log";

const colonnes = {
  id: candidats.id,
  prenom: candidats.prenom,
  nom: candidats.nom,
  email: candidats.email,
  telephone: candidats.telephone,
  poste: candidats.poste,
  intitule: candidats.intitule,
  contrat: candidats.contrat,
  notes: candidats.notes,
  cvPath: candidats.cvPath,
  statut: candidats.statut,
  motifRefus: candidats.motifRefus,
  createdAt: candidats.createdAt,
  restaurant: restaurants.nom,
};

function candidatsAvecRestaurant() {
  return db.select(colonnes).from(candidats).innerJoin(restaurants, eq(candidats.restaurantId, restaurants.id));
}

export type CandidatVue = Awaited<ReturnType<typeof lister>>[number];

export function listerRestaurants() {
  return db.select().from(restaurants).orderBy(restaurants.nom);
}

export function lister() {
  return candidatsAvecRestaurant().orderBy(desc(candidats.createdAt));
}

/** null si l'identifiant est mal formé ou inconnu. */
export async function obtenir(id: string): Promise<CandidatVue | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [c] = await candidatsAvecRestaurant().where(eq(candidats.id, id));
  return c ?? null;
}

/**
 * Crée la fiche (APPEL_RH) puis téléverse le CV. Si le téléversement échoue, la fiche reste
 * sans CV : `cvEnregistre` vaut false et l'interface propose de réessayer.
 */
export async function creer(role: Role, input: CandidatInput, cv: Uint8Array | null) {
  verifierRole("APPEL_RH", role);
  const [{ id }] = await db
    .insert(candidats)
    .values({ ...input, notes: input.notes || null, statut: "APPEL_RH" })
    .returning({ id: candidats.id });

  if (!cv) return { id, cvEnregistre: true };
  try {
    const path = `${id}/${crypto.randomUUID()}.pdf`;
    await upload(path, cv);
    await db.update(candidats).set({ cvPath: path }).where(eq(candidats.id, id));
    return { id, cvEnregistre: true };
  } catch (e) {
    log("cv_echec", { candidatId: id, erreur: String(e) });
    return { id, cvEnregistre: false };
  }
}
