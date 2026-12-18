import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { upload } from "../integrations/storage";
import { db } from "./client";
import {
  candidats,
  debriefs,
  entretiens,
  essais,
  restaurants,
} from "./schema";
import { RAPPORT_IA_INES, RAPPORT_VALIDE_INES, rapportManuel } from "./seed-rapports";

const MIN = 60_000;
const HEURE = 60 * MIN;
const JOUR = 24 * HEURE;

const iso = (d: Date) => d.toISOString().slice(0, 10);

const RESTAURANTS = ["Brasserie Fougue", "Francette", "Riviera Fuga", "Laïa Monceau"] as const;

export async function viderBase(): Promise<void> {
  await db.execute(sql`TRUNCATE restaurants, candidats RESTART IDENTITY CASCADE`);
}

async function cv(candidatId: string, fichier: string): Promise<string> {
  const path = `${candidatId}/${crypto.randomUUID()}.pdf`;
  const bytes = await readFile(join(process.cwd(), "fixtures", fichier));
  await upload(path, new Uint8Array(bytes));
  return path;
}

function transcription(fichier: string): Promise<string> {
  return readFile(join(process.cwd(), "fixtures", "transcriptions", fichier), "utf8");
}

export async function seed(): Promise<void> {
  const now = Date.now();
  const [fougue, francette, riviera, laia] = await db
    .insert(restaurants)
    .values(RESTAURANTS.map((nom) => ({ nom })))
    .returning();

  const [ines, karim, lucas, sofia] = await db
    .insert(candidats)
    .values([
      {
        prenom: "Inès", nom: "Martin", email: "ines.martin@example.com", telephone: "0601020304",
        restaurantId: fougue.id, poste: "cuisine", intitule: "Commis de cuisine", contrat: "cdd",
        notes: "Candidate fictive – essai dans 90 min (démo du rappel Slack).", statut: "ESSAI_PLANIFIE",
      },
      {
        prenom: "Karim", nom: "Benali", email: "karim.benali@example.com", telephone: "0611223344",
        restaurantId: francette.id, poste: "salle", intitule: "Serveur", contrat: "cdi",
        notes: "Candidat fictif.", statut: "ENTRETIEN_FAIT",
      },
      {
        prenom: "Lucas", nom: "Bernard", email: "lucas.bernard@example.com", telephone: "0655667788",
        restaurantId: riviera.id, poste: "salle", intitule: "Serveur extra", contrat: "extra",
        notes: "Candidat fictif.", statut: "DEBRIEF_FAIT",
      },
      {
        prenom: "Sofia", nom: "Rossi", email: "sofia.rossi@example.com", telephone: "0699887766",
        restaurantId: laia.id, poste: "cuisine", intitule: "Chef de partie", contrat: "cdi",
        notes: "Candidate fictive.", statut: "REFUSE", motifRefus: "Prétentions salariales trop élevées.",
      },
    ])
    .returning();

  await db.insert(entretiens).values([
    {
      candidatId: ines.id,
      transcription: await transcription("01-ines-commis-cuisine.txt"),
      rapportIaBrut: RAPPORT_IA_INES,
      rapport: RAPPORT_VALIDE_INES,
      generations: 1,
    },
    { candidatId: karim.id, rapport: rapportManuel("3 ans serveur en brasserie", "Week-end et semaine après 17h") },
    { candidatId: lucas.id, rapport: rapportManuel("4 ans en salle à Lyon", "Soirées, quelques heures par semaine") },
  ]);

  const debutInes = new Date(now + 90 * MIN);
  const debutLucas = new Date(now - 3 * JOUR);
  await db.insert(essais).values([
    { candidatId: ines.id, debut: debutInes, fin: new Date(debutInes.getTime() + 5 * HEURE) },
    {
      candidatId: lucas.id, debut: debutLucas, fin: new Date(debutLucas.getTime() + 5 * HEURE),
      rappelEnvoyeAt: new Date(debutLucas.getTime() - 2 * HEURE),
    },
  ]);

  await db.insert(debriefs).values({
    candidatId: lucas.id, decision: true, explication: "Très à l'aise en salle, rapide et souriant.",
    dateDebut: iso(new Date(now + 7 * JOUR)), dateFin: iso(new Date(now + 37 * JOUR)), heuresSemaine: 12,
  });

  // CV pour tous les candidats. Un upload en échec fait échouer le seed (les fiches déjà insérées restent en base).
  for (const [c, fichier] of [
    [ines, "cv-ines-martin.pdf"],
    [karim, "cv-karim-benali.pdf"],
    [lucas, "cv-lucas-bernard.pdf"],
    [sofia, "cv-sofia-rossi.pdf"],
  ] as const) {
    await db.update(candidats).set({ cvPath: await cv(c.id, fichier) }).where(eq(candidats.id, c.id));
  }
}
