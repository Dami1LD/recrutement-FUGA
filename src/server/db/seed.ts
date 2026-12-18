import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import type { Rapport } from "../../domain/schemas/rapport";
import { upload } from "../integrations/storage";
import { db } from "./client";
import {
  candidats,
  debriefs,
  entretiens,
  essais,
  restaurants,
} from "./schema";

const MIN = 60_000;
const HEURE = 60 * MIN;
const JOUR = 24 * HEURE;

const iso = (d: Date) => d.toISOString().slice(0, 10);

const rapport = (exp: string, expCit: string, dispo: string, dispoCit: string | null): Rapport => ({
  points_forts: [{ texte: "Expérience concrète du service", citation: expCit }],
  points_vigilance: [{ texte: "Mobilité limitée en soirée", citation: "je rentre en bus après 23h" }],
  experience: { texte: exp, citation: expCit },
  disponibilites: { texte: dispo, citation: dispoCit },
});

const TRANSCRIPTIONS = {
  ines:
    "RH : Parlez-moi de votre parcours. Inès : J'ai fait deux ans en brigade à la brasserie Le Zinc, commis de cuisine, surtout au poste garde-manger et un peu au chaud. " +
    "RH : Et vos disponibilités ? Inès : Je suis disponible du mardi au dimanche, mais je rentre en bus après 23h donc je préfère finir avant. " +
    "RH : Des questions sur le poste ? Inès : Oui, sur les horaires de coupure et la formation.",
  karim:
    "RH : Pourquoi FUGA ? Karim : J'aime le rythme du service du soir et le travail d'équipe. RH : Votre expérience ? Karim : Trois ans comme serveur en brasserie, " +
    "j'ai aussi fait de la fermeture de caisse. RH : Disponibilités ? Karim : Plutôt le week-end et en semaine à partir de 17h. Je rentre en bus après 23h.",
  lucas:
    "RH : Racontez-moi votre dernier poste. Lucas : Quatre ans en salle chez Marcel à Lyon, j'ai géré un carré de vingt couverts. RH : Vous cherchez quoi ? " +
    "Lucas : Des extras en soirée, quelques heures par semaine. Je rentre en bus après 23h mais je peux dormir chez un ami.",
};

/** Restaurants ouverts du groupe (fugafamily.com, décembre 2026). FUGA R. (rooftop) est fermé jusqu'au printemps 2027. */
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

export async function seed(): Promise<void> {
  const now = Date.now();
  const [fougue, francette, riviera, laia] = await db
    .insert(restaurants)
    .values(RESTAURANTS.map((nom) => ({ nom })))
    .returning();

  const [ines, karim, lucas] = await db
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
      candidatId: ines.id, transcription: TRANSCRIPTIONS.ines, generations: 1,
      rapport: rapport("2 ans commis de cuisine en brigade", "j'ai fait deux ans en brigade", "Du mardi au dimanche", "Je suis disponible du mardi au dimanche"),
    },
    {
      candidatId: karim.id, transcription: TRANSCRIPTIONS.karim, generations: 1,
      rapport: rapport("3 ans serveur en brasserie", "Trois ans comme serveur en brasserie", "Week-end et semaine après 17h", "Plutôt le week-end et en semaine à partir de 17h"),
    },
    {
      candidatId: lucas.id, transcription: TRANSCRIPTIONS.lucas, generations: 1,
      rapport: rapport("4 ans en salle à Lyon", "Quatre ans en salle chez Marcel à Lyon", "Soirées, quelques heures par semaine", "des extras en soirée, quelques heures par semaine"),
    },
  ]);
  // rapport_ia_brut = rapport (pas d'appel IA pour le seed : ne consomme pas de quota)
  await db.execute(sql`UPDATE entretiens SET rapport_ia_brut = rapport`);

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

  // CV : 2 candidats. Le candidat reste valide sans CV si l'upload échoue.
  const cvInes = await cv(ines.id, "cv-ines-martin.pdf");
  const cvLucas = await cv(lucas.id, "cv-lucas-bernard.pdf");
  await db.execute(sql`UPDATE candidats SET cv_path = ${cvInes} WHERE id = ${ines.id}`);
  await db.execute(sql`UPDATE candidats SET cv_path = ${cvLucas} WHERE id = ${lucas.id}`);
}
