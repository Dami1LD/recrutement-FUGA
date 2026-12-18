CREATE TABLE "appels_ia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "appels_ia_created_at_idx" ON "appels_ia" USING btree ("created_at");