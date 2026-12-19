# Modèle de données

## Modèle de données

Une table par étape, en relation 1-1 avec le candidat ; colonnes typées là où il y a des règles, JSONB seulement pour le rapport IA. Les règles critiques sont doublées en base (CHECK) et dans Zod.

```mermaid
erDiagram
  restaurants ||--o{ candidats : accueille
  candidats ||--o| entretiens : a
  candidats ||--o| essais : a
  candidats ||--o| debriefs : a
  candidats ||--o| infos_admin : a
  restaurants { uuid id PK
    text nom "UNIQUE NOT NULL" }
  candidats { uuid id PK
    text prenom "NOT NULL"
    text nom "NOT NULL"
    text email "NOT NULL"
    text telephone "NOT NULL"
    uuid restaurant_id FK "NOT NULL"
    poste_enum poste "salle|cuisine"
    text intitule "NOT NULL"
    contrat_enum contrat "cdi|cdd|extra"
    text notes
    text cv_path
    statut_enum statut "NOT NULL"
    text motif_refus
    timestamptz created_at
    timestamptz updated_at }
  entretiens { uuid candidat_id PK,FK
    text transcription
    jsonb rapport_ia_brut
    jsonb rapport
    int generations "0..5" }
  essais { uuid candidat_id PK,FK
    timestamptz debut "NOT NULL"
    timestamptz fin "NOT NULL"
    timestamptz rappel_envoye_at
    timestamptz rappel_echec_at }
  debriefs { uuid candidat_id PK,FK
    bool decision "NOT NULL"
    text explication "NOT NULL"
    date date_debut
    date date_fin
    int heures_semaine }
  infos_admin { uuid candidat_id PK,FK
    date date_naissance "NOT NULL"
    text adresse "NOT NULL"
    text nir "NOT NULL"
    text iban "NOT NULL"
    numeric salaire_horaire "NOT NULL" }
```

**Enums** : `statut` = APPEL\_RH, ENTRETIEN\_FAIT, ESSAI\_PLANIFIE, DEBRIEF\_FAIT, VALIDE\_RH, REFUSE.

**Contraintes**

- `essais` : CHECK (fin > debut).
- `debriefs` : CHECK (date\_fin IS NULL OR date\_fin >= date\_debut), CHECK (heures\_semaine IS NULL OR heures\_semaine BETWEEN 1 AND 48).
- `entretiens` : CHECK (generations BETWEEN 0 AND 5).
- Toutes les FK vers `candidats` en ON DELETE CASCADE (utile au TRUNCATE du reset).

**Index utiles aux requêtes réelles**

- `essais (debut) WHERE rappel_envoye_at IS NULL` : requête du cron.
- `candidats (statut, created_at DESC)` : liste filtrée par étape.

**Seed** (`server/db/seed.ts`, réutilisé par le reset) : Brasserie Fougue, Francette, Riviera Fuga, Laïa Monceau (restaurants ouverts du groupe, d'après fugafamily.com) ; un CDI en ENTRETIEN\_FAIT, un CDD en ESSAI\_PLANIFIE (essai dans 90 min, pour déclencher le rappel), un extra en DEBRIEF\_FAIT, un candidat REFUSE ; rapports déjà générés pour ne pas consommer de quota.
