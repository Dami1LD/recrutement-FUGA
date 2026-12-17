CREATE TYPE "public"."contrat" AS ENUM('cdi', 'cdd', 'extra');--> statement-breakpoint
CREATE TYPE "public"."poste" AS ENUM('salle', 'cuisine');--> statement-breakpoint
CREATE TYPE "public"."statut" AS ENUM('APPEL_RH', 'ENTRETIEN_FAIT', 'ESSAI_PLANIFIE', 'DEBRIEF_FAIT', 'VALIDE_RH', 'REFUSE');--> statement-breakpoint
CREATE TABLE "candidats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prenom" text NOT NULL,
	"nom" text NOT NULL,
	"email" text NOT NULL,
	"telephone" text NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"poste" "poste" NOT NULL,
	"intitule" text NOT NULL,
	"contrat" "contrat" NOT NULL,
	"notes" text,
	"cv_path" text,
	"statut" "statut" DEFAULT 'APPEL_RH' NOT NULL,
	"motif_refus" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "debriefs" (
	"candidat_id" uuid PRIMARY KEY NOT NULL,
	"decision" boolean NOT NULL,
	"explication" text NOT NULL,
	"date_debut" date,
	"date_fin" date,
	"heures_semaine" integer,
	CONSTRAINT "debriefs_dates_check" CHECK ("debriefs"."date_fin" IS NULL OR "debriefs"."date_fin" >= "debriefs"."date_debut"),
	CONSTRAINT "debriefs_heures_check" CHECK ("debriefs"."heures_semaine" IS NULL OR "debriefs"."heures_semaine" BETWEEN 1 AND 48)
);
--> statement-breakpoint
CREATE TABLE "entretiens" (
	"candidat_id" uuid PRIMARY KEY NOT NULL,
	"transcription" text,
	"rapport_ia_brut" jsonb,
	"rapport" jsonb,
	"generations" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "entretiens_generations_check" CHECK ("entretiens"."generations" BETWEEN 0 AND 5)
);
--> statement-breakpoint
CREATE TABLE "essais" (
	"candidat_id" uuid PRIMARY KEY NOT NULL,
	"debut" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"rappel_envoye_at" timestamp with time zone,
	CONSTRAINT "essais_fin_check" CHECK ("essais"."fin" > "essais"."debut")
);
--> statement-breakpoint
CREATE TABLE "infos_admin" (
	"candidat_id" uuid PRIMARY KEY NOT NULL,
	"date_naissance" date NOT NULL,
	"adresse" text NOT NULL,
	"nir" text NOT NULL,
	"iban" text NOT NULL,
	"salaire_horaire" numeric NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restaurants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	CONSTRAINT "restaurants_nom_unique" UNIQUE("nom")
);
--> statement-breakpoint
ALTER TABLE "candidats" ADD CONSTRAINT "candidats_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debriefs" ADD CONSTRAINT "debriefs_candidat_id_candidats_id_fk" FOREIGN KEY ("candidat_id") REFERENCES "public"."candidats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entretiens" ADD CONSTRAINT "entretiens_candidat_id_candidats_id_fk" FOREIGN KEY ("candidat_id") REFERENCES "public"."candidats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "essais" ADD CONSTRAINT "essais_candidat_id_candidats_id_fk" FOREIGN KEY ("candidat_id") REFERENCES "public"."candidats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "infos_admin" ADD CONSTRAINT "infos_admin_candidat_id_candidats_id_fk" FOREIGN KEY ("candidat_id") REFERENCES "public"."candidats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "candidats_statut_created_idx" ON "candidats" USING btree ("statut","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "essais_rappel_idx" ON "essais" USING btree ("debut") WHERE "essais"."rappel_envoye_at" IS NULL;