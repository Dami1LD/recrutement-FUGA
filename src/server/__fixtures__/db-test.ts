import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { ZodError } from "zod";
import type { Contrat } from "@/domain/types/contrat";
import type { Statut } from "@/domain/types/statut";
import { candidats, debriefs, entretiens, essais, infosAdmin, restaurants } from "../db/schema";

/**
 * Postgres en mémoire (PGlite) avec les vraies migrations : les tests de services exercent le SQL,
 * les CHECK et les transactions réels. À brancher via `vi.mock("../db/client", ...)`.
 */
export async function creerBaseDeTest() {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}
/** Structurel : accepte la base PGlite comme la base `db` du client (substituée par vi.mock). */
export type BaseDeTest = PgDatabase<PgQueryResultHKT, Record<string, never>>;

export const viderTables = (db: BaseDeTest) => db.execute(sql`TRUNCATE restaurants, candidats, appels_ia CASCADE`);

/** UUID v4 valide mais absent de la base. */
export const ID_INCONNU = "00000000-0000-4000-8000-000000000000";

const HEURE = 3_600_000;
export const dansHeures = (n: number): Date => new Date(Date.now() + n * HEURE);
/** Jour civil UTC décalé de n jours (suffisant : les tests évitent les bords de minuit). */
export const jourIso = (n: number): string => dansHeures(n * 24).toISOString().slice(0, 10);

export const ADMIN_VALIDE = {
  dateNaissance: "2000-01-01",
  adresse: "1 rue de Rivoli 75001 Paris",
  nir: "269054958815780",
  iban: "FR1420041010050500013M02606",
  salaireHoraire: 12.5,
};

export const RAPPORT = {
  points_forts: [{ texte: "Ponctuel", citation: "toujours à l'heure" }],
  points_vigilance: [],
  experience: { texte: "2 ans en brigade", citation: null },
  disponibilites: { texte: "non mentionné", citation: null },
};

type Options = { statut?: Statut; contrat?: Contrat; restaurantId?: string };

export async function insererRestaurant(db: BaseDeTest, nom = "FUGA Bastille"): Promise<string> {
  await db.insert(restaurants).values({ nom }).onConflictDoNothing();
  const [r] = await db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.nom, nom));
  return r.id;
}

/** Fiche candidat directement dans le statut voulu (sans passer par les services). */
export async function insererCandidat(db: BaseDeTest, { statut = "APPEL_RH", contrat = "cdd", restaurantId }: Options = {}) {
  const [{ id }] = await db
    .insert(candidats)
    .values({
      prenom: "Inès",
      nom: "Martin",
      email: "ines@example.com",
      telephone: "0601020304",
      restaurantId: restaurantId ?? (await insererRestaurant(db)),
      poste: "cuisine",
      intitule: "Commis de cuisine",
      contrat,
      statut,
    })
    .returning({ id: candidats.id });
  return id;
}

export const insererEssai = (db: BaseDeTest, candidatId: string, debut = dansHeures(24), rappelEnvoyeAt: Date | null = null) =>
  db.insert(essais).values({ candidatId, debut, fin: new Date(debut.getTime() + 5 * HEURE), rappelEnvoyeAt });

export const insererEntretien = (db: BaseDeTest, candidatId: string, valeurs: Partial<typeof entretiens.$inferInsert> = {}) =>
  db.insert(entretiens).values({ candidatId, ...valeurs });

export const insererDebrief = (db: BaseDeTest, candidatId: string, valeurs: Partial<typeof debriefs.$inferInsert> = {}) =>
  db
    .insert(debriefs)
    .values({
      candidatId,
      decision: true,
      explication: "Très bon essai",
      dateDebut: jourIso(10),
      dateFin: jourIso(40),
      ...valeurs,
    });

export const insererAdmin = (db: BaseDeTest, candidatId: string) =>
  db.insert(infosAdmin).values({ candidatId, ...ADMIN_VALIDE, salaireHoraire: String(ADMIN_VALIDE.salaireHoraire) });

/** Code d'une DomainError rejetée par la promesse, ou null si elle aboutit. */
export async function codeRejet(promesse: Promise<unknown>): Promise<string | null> {
  try {
    await promesse;
    return null;
  } catch (e) {
    if (e instanceof Error && "code" in e && typeof e.code === "string") return e.code;
    throw e;
  }
}

/** Champs (triés, dédoublonnés) d'une ZodError rejetée par la promesse, ou [] si elle aboutit. */
export async function champsRejetes(promesse: Promise<unknown>): Promise<string[]> {
  try {
    await promesse;
    return [];
  } catch (e) {
    if (e instanceof ZodError) return [...new Set(e.issues.map((i) => String(i.path[0] ?? "_")))].sort();
    throw e;
  }
}
