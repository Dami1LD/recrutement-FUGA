import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { Rapport } from "../../domain/schemas/rapport";
import { CONTRATS } from "../../domain/types/contrat";
import { POSTES } from "../../domain/types/poste";
import { STATUTS } from "../../domain/types/statut";

export const statutEnum = pgEnum("statut", STATUTS);
export const posteEnum = pgEnum("poste", POSTES);
export const contratEnum = pgEnum("contrat", CONTRATS);

export const restaurants = pgTable("restaurants", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull().unique(),
});

export const candidats = pgTable(
  "candidats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prenom: text("prenom").notNull(),
    nom: text("nom").notNull(),
    email: text("email").notNull(),
    telephone: text("telephone").notNull(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    poste: posteEnum("poste").notNull(),
    intitule: text("intitule").notNull(),
    contrat: contratEnum("contrat").notNull(),
    notes: text("notes"),
    cvPath: text("cv_path"),
    statut: statutEnum("statut").notNull().default("APPEL_RH"),
    motifRefus: text("motif_refus"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("candidats_statut_created_idx").on(t.statut, t.createdAt.desc())],
);

const candidatId = () =>
  uuid("candidat_id")
    .primaryKey()
    .references(() => candidats.id, { onDelete: "cascade" });

export const entretiens = pgTable(
  "entretiens",
  {
    candidatId: candidatId(),
    transcription: text("transcription"),
    rapportIaBrut: jsonb("rapport_ia_brut").$type<Rapport>(),
    rapport: jsonb("rapport").$type<Rapport>(),
    generations: integer("generations").notNull().default(0),
  },
  (t) => [check("entretiens_generations_check", sql`${t.generations} BETWEEN 0 AND 5`)],
);

export const essais = pgTable(
  "essais",
  {
    candidatId: candidatId(),
    debut: timestamp("debut", { withTimezone: true }).notNull(),
    fin: timestamp("fin", { withTimezone: true }).notNull(),
    rappelEnvoyeAt: timestamp("rappel_envoye_at", { withTimezone: true }),
    /** Dernier échec d'envoi du rappel (remis à NULL à l'envoi réussi ou si l'essai change). */
    rappelEchecAt: timestamp("rappel_echec_at", { withTimezone: true }),
  },
  (t) => [
    check("essais_fin_check", sql`${t.fin} > ${t.debut}`),
    index("essais_rappel_idx").on(t.debut).where(sql`${t.rappelEnvoyeAt} IS NULL`),
  ],
);

export const debriefs = pgTable(
  "debriefs",
  {
    candidatId: candidatId(),
    decision: boolean("decision").notNull(),
    explication: text("explication").notNull(),
    dateDebut: date("date_debut"),
    dateFin: date("date_fin"),
    heuresSemaine: integer("heures_semaine"),
  },
  (t) => [
    check("debriefs_dates_check", sql`${t.dateFin} IS NULL OR ${t.dateFin} >= ${t.dateDebut}`),
    check(
      "debriefs_heures_check",
      sql`${t.heuresSemaine} IS NULL OR ${t.heuresSemaine} BETWEEN 1 AND 48`,
    ),
  ],
);

export const infosAdmin = pgTable("infos_admin", {
  candidatId: candidatId(),
  dateNaissance: date("date_naissance").notNull(),
  adresse: text("adresse").notNull(),
  nir: text("nir").notNull(),
  iban: text("iban").notNull(),
  salaireHoraire: numeric("salaire_horaire").notNull(),
});

/** Un appel au LLM par ligne : sert au rate limit global (pas d'authentification, donc pas de limite par utilisateur). */
export const appelsIa = pgTable(
  "appels_ia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("appels_ia_created_at_idx").on(t.createdAt)],
);
