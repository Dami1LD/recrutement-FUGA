# Architecture, code et flux

## Architecture

Un monolithe Next.js sur Vercel porte l’interface et le serveur ; Supabase fournit Postgres et le stockage des CV ; seuls Gemini, Slack et cron-job.org sont externes, et Skello et Payfit ne sont jamais appelés.

```mermaid
flowchart LR
  U[Navigateur mobile<br/>RH / Terrain] --> N
  subgraph V[Vercel - Next.js]
    N[Pages + server actions] --> S[server/services]
    R[Routes /api/cron, /api/demo, /api/health] --> S
    S --> D[domain/ pur]
  end
  S -->|Drizzle| PG[(Supabase Postgres)]
  S -->|service_role| ST[(Supabase Storage<br/>bucket privé cvs)]
  S -->|AI SDK, generateObject| G[Gemini Flash<br/>offre gratuite]
  S -->|Incoming Webhook| SL[Slack de test]
  C[cron-job.org<br/>toutes les 5 min] -->|Bearer CRON_SECRET| R
  S -.->|JSON affiché seulement| SK[Skello]
  S -.->|JSON affiché seulement| PF[Payfit]
```

| Choix | Pourquoi | Alternative écartée |
| --- | --- | --- |
| Next.js App Router, un seul déploiement | pas de CORS, pas de démarrage à froid, front et back ensemble | NestJS + React : Render gratuit s’endort après 15 min |
| Supabase (Postgres + Storage) | gratuit, une seule console pour base et fichiers | Neon + S3 : deux comptes |
| Drizzle | léger en serverless, migrations SQL lisibles, CHECK et index partiels simples | Prisma : client lourd, SQL brut pour les contraintes |
| Vercel AI SDK + Gemini Flash | schéma Zod réutilisé, fournisseur changeable en une ligne, gratuit | SDK Google direct : conversion de schéma et validation à la main |
| cron-job.org | toutes les 5 min, gratuit, historique et alertes | cron Vercel Hobby limité à un passage par jour |
| Slack Incoming Webhook | message réel en 5 min de configuration | `chat.scheduleMessage` : app Slack, annulation à gérer |
| Tailwind + shadcn/ui | composants accessibles, thème unique par variables CSS | design system atomique complet : trop coûteux pour 6 écrans |
| Vitest | rapide, TypeScript natif | Jest : configuration plus lourde |

Ce qui tourne où : rendu et actions dans des fonctions serverless Vercel ; logique métier dans `domain/` (synchrone, pur) ; rappels déclenchés de l’extérieur par cron-job.org ; aucun worker permanent.

## Arborescence du code

Les dépendances vont dans un seul sens : app → server/services → (domain, server/integrations, server/repositories) ; repositories → server/db. `domain/` n’importe que Zod et reste pur, donc testable sans base ni réseau. Les tests sont à côté du fichier testé.

```
src/
  app/                              # UI + points d'entrée, logique minimale
    layout.tsx                      # en-tête, sélecteur de rôle, bandeau « Données fictives »
    page.tsx                        # → <CandidatList/>
    candidats/new/page.tsx          # → <CandidatForm/>
    candidats/[id]/page.tsx         # → <CandidatDetail/> (frise des 5 étapes)
    candidats/[id]/actions.ts       # server actions : Zod → service → revalidatePath (dont transcrireAudio)
    candidats/actions.ts            # creerCandidat, setRole
    api/cron/reminders/route.ts     # GET, Bearer CRON_SECRET
    api/demo/reset/route.ts         # POST, réinitialisation
    api/health/route.ts             # GET, SELECT 1
  components/
    ui/                             # shadcn (button, card, badge, input, select, sheet…)
    candidat/                       # StepTimeline, RapportForm, EnregistreurAudio, DebriefForm, AdminForm, JsonPreview
  domain/                           # pur, testé unitairement (tests à côté du fichier)
    types/                          # enums + types écrits à la main : statut, role, contrat, poste, candidat
    statuts.ts                      # graphe des transitions (sans rôle), estFinal
    permissions.ts                  # rôle requis par destination, autoriserTransition(de, vers, role)
    schemas/                        # un schéma Zod par fichier
      candidat.ts rapport.ts audio.ts essai.ts debrief.ts admin.ts
    validators/                     # fonctions pures, pas des schémas
      nir.ts iban.ts cv.ts date-iso.ts
    payloads/                       # un builder par fichier
      skello.ts payfit.ts slack.ts masques.ts
    citations.ts                    # vérification des citations
    dates.ts                        # TZ Europe/Paris, fenêtre 2h, conversions
    errors.ts                       # DomainError + codes
    __fixtures__/                   # valeurs et helpers de test (IBAN/NIR valides, champsEnErreur…)
  server/
    services/                       # logique métier seule (rôles, règles, orchestration), jamais d'accès direct à la base
    repositories/                   # tout l'accès Drizzle, un fichier par table (candidats, essais, entretiens, debriefs, infos-admin, appels-ia)
    integrations/                   # llm.ts (rapport, transcription, replis Groq), slack.ts, storage.ts
    db/                             # schema.ts, client.ts, transaction.ts (avecTransaction, Executeur), seed.ts
    safe-action.ts                  # wrapper ActionResult
    log.ts                          # logs JSON une ligne
drizzle/                            # migrations SQL générées
fixtures/                           # transcriptions (dont une piège), 2 CV PDF
scripts/eval-rapport.ts             # évaluation IA sur les fixtures
.github/workflows/ci.yml            # lint, typecheck, test
.env.example
```

Convention : `page.tsx` ne fait qu’importer un composant nommé ; les noms de fichiers sont en français pour le métier (candidat, debrief) et en anglais pour la technique (schema, client).

Conventions de la couche données : un repository ne contient aucune règle métier (requêtes, un fichier par table) ; une fonction qui doit participer à une transaction reçoit un `Executeur` en dernier paramètre ; un service ouvre une transaction uniquement via `avecTransaction` (`server/db/transaction.ts`) et ne manipule jamais Drizzle. Les tests de services restent sur PGlite avec les vraies migrations, donc ils couvrent aussi les repositories.

Conventions du `domain/` :

- Pas de fichier `index.ts` (barrel) : imports directs du fichier concerné.
- `types/` contient les enums (`as const`) et les types écrits à la main. Un type déduit d’un schéma Zod (`z.infer`) reste dans le fichier du schéma : une seule source de vérité.
- Les enums du domaine sont la source unique : `server/db/schema.ts` les importe pour ses `pgEnum`.
- Les rôles ne sont pas dans `statuts.ts` : le graphe (quelles transitions existent) et les droits (qui peut les faire) sont deux règles distinctes.
- Tests en Arrange / Act / Assert, avec les commentaires de section ; valeurs réutilisables dans `__fixtures__/`, jamais dans le code de production.

## Flux détaillés

Tout est synchrone dans une server action, sauf le rappel Slack, déclenché de l’extérieur par le cron. Chaque transition passe par le même schéma : Zod → contrôle du rôle → UPDATE conditionnel sur le statut → effets → revalidatePath.

**Parcours complet**

```mermaid
sequenceDiagram
  actor RH
  actor T as Terrain
  participant App as Next.js (actions + services)
  participant DB as Postgres
  participant ST as Storage
  participant LLM as Gemini
  participant Cron as cron-job.org
  participant SL as Slack
  RH->>App: creerCandidat(fiche, CV)
  App->>DB: INSERT candidats (APPEL_RH)
  App->>ST: upload cvs/{id}/{uuid}.pdf
  App->>DB: UPDATE cv_path
  T->>App: genererRapport(id, transcription)
  App->>LLM: generateObject(rapportSchema), timeout 25 s
  LLM-->>App: rapport JSON
  App->>App: vérifier citations (domain)
  App->>DB: UPSERT entretiens.rapport_ia_brut, compteur +1
  T->>App: validerEntretien(id, rapport corrigé, essai)
  App->>DB: TX : entretiens.rapport, essais, statut APPEL_RH→ESSAI_PLANIFIE
  App-->>T: payload Skello
  Cron->>App: GET /api/cron/reminders
  App->>DB: SELECT essais dans ≤ 2h, non envoyés
  App->>DB: UPDATE rappel_envoye_at WHERE IS NULL RETURNING
  App->>SL: POST webhook, timeout 5 s
  T->>App: enregistrerDebrief(id, débrief)
  App->>DB: TX : INSERT debriefs, statut→DEBRIEF_FAIT
  RH->>App: validerRH(id, infos admin)
  App->>DB: TX : INSERT infos_admin, statut→VALIDE_RH
  App-->>RH: payload Payfit
```

**F1 — Création de fiche** : `candidats/actions.ts#creerCandidat` → `candidatSchema.parse` + contrôle taille, type et octets `%PDF` → `candidats.service.creer` vérifie le rôle RH → INSERT (statut APPEL\_RH) → `storage.upload` → UPDATE `cv_path` ; si l’upload échoue, le service renvoie `cvEnregistre: false` (le candidat reste, l’échec est loggé) et l’action redirige vers la fiche avec `?cv=echec`, qui affiche « CV non enregistré, réessayer » → `revalidatePath("/")` puis redirection (hors de `safeAction`, pour ne pas avaler la redirection).

**F2 — Génération du rapport** : `genererRapport` → transcription 200 à 15 000 caractères, statut APPEL\_RH, rôle Terrain, compteur < 5 → `llm.genererRapport(transcription)` avec temperature 0, prompt « français, non mentionné si absent, citation mot pour mot » → `domain/citations.verifier(rapport, transcription)` ajoute les alertes → UPSERT `rapport_ia_brut` et compteur, sans transition → renvoie rapport + alertes au formulaire. Échec LLM → `IA_INDISPONIBLE`, formulaire vide.

**F2 bis — Transcription audio** : `EnregistreurAudio` (navigateur, accord coché) enregistre via MediaRecorder (15 min max, chrono, alerte à 14 min) ou importe un fichier → contrôle de taille (3,8 Mo) → `transcrireAudio(id, FormData)` → `audioSchema` (taille, format, type déduit de l'extension si besoin) → `entretien.transcrire` : rôle Terrain, statut APPEL\_RH, `consommerAppelIa()` (pas le quota par candidat) → `llm.transcrireAudio` : Gemini 35 s, puis Whisper (Groq) 20 s si `GROQ_API_KEY` → `{ texte }` ajouté au champ après une ligne vide. L'audio n'est jamais stocké ni loggé, et le texte non plus ; en cas d'échec il reste en mémoire de la page (Réessayer / Télécharger).

```mermaid
sequenceDiagram
  actor T as Manager
  participant N as EnregistreurAudio (navigateur)
  participant A as transcrireAudio (action)
  participant S as services/entretien
  participant G as Gemini
  participant W as Whisper (Groq)
  T->>N: coche l'accord, enregistre ou importe
  N->>N: contrôle la taille (3,8 Mo)
  N->>A: FormData { audio }
  A->>S: transcrire(role, id, audio)
  S->>S: rôle, statut APPEL_RH, consommerAppelIa()
  S->>G: audio + consigne (35 s)
  alt Gemini échoue et GROQ_API_KEY définie
    S->>W: audio (20 s)
    W-->>S: texte non étiqueté
  end
  S-->>N: ActionResult { texte }
  N->>T: texte ajouté au champ, à relire
```

**F3 — Validation de l’entretien et essai** : `validerEntretien` → `rapportSchema` + `essaiSchema` (début futur, fin > début) → transaction : UPDATE entretiens.rapport, INSERT essais, UPDATE statut WHERE statut = ‘APPEL\_RH’ (0 ligne → `DEJA_TRAITE`) → `buildSkelloShift` renvoyé.

**F4 — Rappel** : route cron → contrôle du Bearer (sinon 401) → `rappels.service.envoyerDus()` → SELECT des essais dus → pour chacun, réservation puis `slack.post(buildSlackMessage)` ; échec → remise à NULL → log `{ envoyes, echecs }`. Le bouton de démo appelle `rappels.service.envoyer(id)` sans condition de fenêtre.

**F5 — Débrief** : `enregistrerDebrief` → `debriefSchema` (union discriminée sur `decision` ; la branche « oui » dépend du contrat du candidat, lu en base, jamais pris du client) + date début ≥ date d’essai → transaction INSERT + statut ESSAI\_PLANIFIE → DEBRIEF\_FAIT.

**F6 — Validation RH** : `validerRH` → débrief oui : `adminSchema` (NIR clé 97, IBAN mod 97), transaction INSERT infos\_admin + statut → VALIDE\_RH, puis `buildPayfitEmployee` (NIR et IBAN masqués à l’affichage) ; débrief non : statut → REFUSE, pas de payload.

**F7 — Réinitialisation** : POST `/api/demo/reset` → TRUNCATE des tables (CASCADE) → vidage du bucket → `seed()` → 200.
