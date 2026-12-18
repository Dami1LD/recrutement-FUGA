import { and, desc, eq } from "drizzle-orm";
import type { CandidatInput } from "@/domain/schemas/candidat";
import type { Contrat } from "@/domain/types/contrat";
import type { Statut } from "@/domain/types/statut";
import { db } from "../db/client";
import type { Executeur } from "../db/transaction";
import { candidats, essais, restaurants } from "../db/schema";

type Candidat = typeof candidats.$inferSelect;
type Restaurant = typeof restaurants.$inferSelect;

/** Fiche candidat avec le nom de son restaurant. */
export type CandidatVue = Omit<Candidat, "restaurantId" | "updatedAt"> & { restaurant: string };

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

const avecRestaurant = () => db.select(colonnes).from(candidats).innerJoin(restaurants, eq(candidats.restaurantId, restaurants.id));

export function listerRestaurants(): Promise<Restaurant[]> {
  return db.select().from(restaurants).orderBy(restaurants.nom);
}

export function lister(): Promise<CandidatVue[]> {
  return avecRestaurant().orderBy(desc(candidats.createdAt));
}

export async function obtenir(id: string): Promise<CandidatVue | null> {
  const [c] = await avecRestaurant().where(eq(candidats.id, id));
  return c ?? null;
}

/** Insère la fiche au statut APPEL_RH et renvoie son identifiant. */
export async function inserer(input: CandidatInput): Promise<string> {
  const [{ id }] = await db
    .insert(candidats)
    .values({ ...input, notes: input.notes || null, statut: "APPEL_RH" })
    .returning({ id: candidats.id });
  return id;
}

export async function definirCv(id: string, cvPath: string): Promise<void> {
  await db.update(candidats).set({ cvPath }).where(eq(candidats.id, id));
}

export async function statutDe(id: string, exec: Executeur = db): Promise<Statut | null> {
  const [c] = await exec.select({ statut: candidats.statut }).from(candidats).where(eq(candidats.id, id));
  return c?.statut ?? null;
}

/**
 * UPDATE conditionnel : n'écrit que si le statut est toujours `de`. Renvoie false si une autre
 * requête est passée entre-temps. `motifRefus` est écrit dans le même UPDATE.
 */
export async function changerStatut(id: string, de: Statut, vers: Statut, motifRefus: string | undefined, exec: Executeur): Promise<boolean> {
  const modifiees = await exec
    .update(candidats)
    .set({ ...(motifRefus === undefined ? {} : { motifRefus }), statut: vers, updatedAt: new Date() })
    .where(and(eq(candidats.id, id), eq(candidats.statut, de)))
    .returning({ id: candidats.id });
  return modifiees.length > 0;
}

export type ContexteDebrief = { contrat: Contrat; debutEssai: Date | null };

/** Contrat du candidat et début de son essai (null sans essai) ; null si la fiche n'existe pas. */
export async function contexteDebrief(id: string, exec: Executeur): Promise<ContexteDebrief | null> {
  const [ctx] = await exec
    .select({ contrat: candidats.contrat, debutEssai: essais.debut })
    .from(candidats)
    .leftJoin(essais, eq(essais.candidatId, candidats.id))
    .where(eq(candidats.id, id));
  return ctx ?? null;
}
