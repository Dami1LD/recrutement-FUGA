# Cadrage – Module suivi candidats FUGA

## 1. Résumé

Un module web mobile-first suit un candidat FUGA (salle ou cuisine, CDI/CDD/extra) de l’appel RH à la fiche Payfit, en un parcours simple qui marche de bout en bout. Rendu : lundi 21/12 à 9h (lien en ligne, code, une page de choix), environ 4h de travail.

**Utilisateurs et rôles** (sans authentification, sélecteur de rôle en en-tête, rôle en cookie, contrôlé côté serveur) :

- **RH** : crée la fiche (étape 1), valide et saisit l’administratif (étape 5).
- **Terrain** (manager ou chef) : transcription d’entretien, rapport IA, date d’essai (étape 2), débrief (étape 4).
- **Équipe ops du restaurant** : reçoit le rappel Slack (étape 3), aucune action dans le module.

**Inclus**

- Fiche candidat avec CV PDF, restaurant, poste, contrat, notes.
- Rapport IA depuis une transcription texte (Gemini Flash gratuit), modifiable avant enregistrement, avec citations vérifiées par le code.
- Planification de l’essai, payload Skello affiché.
- Rappel Slack réel (webhook de test) 2h avant, via cron externe, plus bouton de démo.
- Débrief conditionnel au contrat (Zod).
- Validation RH avec formulaire administratif complet et bloquant, payload Payfit affiché.
- Statut REFUSE possible à toute étape, seed de démo et bouton Réinitialiser.

**Exclus (volontairement)**

- Authentification réelle, enregistrement et transcription audio (bonus si temps), analyse IA du CV.
- Connexion réelle à Skello et Payfit (interdit par le sujet), un canal Slack par restaurant.
- Chiffrement au repos du NIR et de l’IBAN, purge RGPD automatique, tests end-to-end automatisés.

## 2. User stories et règles métier

La machine à états est linéaire : APPEL\_RH → ENTRETIEN\_FAIT → ESSAI\_PLANIFIE → DEBRIEF\_FAIT → VALIDE\_RH, avec REFUSE (motif obligatoire) possible depuis tout état non final. Pas de retour arrière : seules les données de l’étape en cours sont modifiables.

| Transition | Rôle | Condition |
| --- | --- | --- |
| création → APPEL\_RH | RH | fiche valide (Zod), CV PDF ≤ 2 Mo |
| APPEL\_RH → ENTRETIEN\_FAIT → ESSAI\_PLANIFIE | Terrain | rapport enregistré + date d’essai dans le futur |
| ESSAI\_PLANIFIE → DEBRIEF\_FAIT | Terrain | débrief valide selon le contrat |
| DEBRIEF\_FAIT (oui) → VALIDE\_RH | RH | toutes les infos admin remplies et valides |
| DEBRIEF\_FAIT (non) → REFUSE | RH | clôture validée, aucune fiche Payfit |
| tout état non final → REFUSE | RH ou Terrain | motif obligatoire |

**US1 — Créer la fiche (RH)**

- Given le rôle RH, When je remplis nom, prénom, e-mail, téléphone, restaurant, poste (salle/cuisine), intitulé, contrat, notes et un CV PDF, Then le candidat apparaît en APPEL\_RH dans la liste.
- Given un fichier non PDF ou > 2 Mo, When j’envoie, Then le formulaire affiche une erreur sur le champ CV et rien n’est créé.
- Given l’upload du CV échoue après insertion, Then le candidat existe sans CV et un message « CV non enregistré, réessayer » s’affiche sur sa fiche.
- Given aucun fichier choisi, Then la fiche est créée sans CV (le CV est facultatif).

**US2 — Rapport d’entretien IA (Terrain)**

- Given un candidat en APPEL\_RH, When je colle une transcription de 200 à 15 000 caractères et clique « Générer », Then un formulaire pré-rempli s’affiche : points forts, points de vigilance, expérience, disponibilités, chacun avec sa citation.
- Given une citation absente de la transcription (après normalisation espaces/casse), Then le point est marqué ⚠️ « citation introuvable ».
- Given une information absente de la transcription, Then le champ vaut « non mentionné ».
- Given l’IA indisponible, en timeout ou quota dépassé, Then message « IA indisponible, remplissez à la main » et formulaire vide utilisable.
- Given 5 générations déjà faites pour ce candidat, Then le bouton est désactivé.
- When je corrige puis valide avec une date et heure d’essai (début, fin), Then rapport humain et rapport\_ia\_brut sont conservés, statut ESSAI\_PLANIFIE, payload Skello visible.

**US3 — Rappel Slack**

- Given un essai ESSAI\_PLANIFIE commençant dans ≤ 2h et rappel non envoyé, When le cron passe (toutes les 5 min), Then un message part sur le canal de test et rappel\_envoye\_at est renseigné.
- Given un rappel déjà envoyé, Then aucun second envoi.
- Given le webhook en échec, Then rappel\_envoye\_at repasse à NULL et le passage suivant réessaie.
- Given la date d’essai modifiée, Then rappel\_envoye\_at est remis à NULL.
- When je clique « Envoyer le rappel maintenant (démo) », Then le même service envoie sans condition de fenêtre.

**US4 — Débrief (Terrain)**

- Toujours : décision oui/non + explication obligatoire.
- Si oui : CDI → date de début ; CDD → début et fin ; extra → début, fin et heures/semaine (1 à 48).
- Règles : fin ≥ début, début ≥ date d’essai. Si non : pas de dates ni d’heures.

**US5 — Validation RH**

- Given un débrief oui, When je remplis date de naissance, adresse, NIR, IBAN et salaire horaire, Then validation possible seulement si tout est valide (NIR : 15 chiffres + clé, IBAN : modulo 97) ; statut VALIDE\_RH et payload Payfit affiché avec bouton copier, NIR et IBAN masqués à l’affichage.
- Given un débrief non, When je valide la clôture, Then statut REFUSE, aucun payload Payfit.

**US6 — Démo**

- When je clique « Réinitialiser la démo » et confirme, Then base et bucket sont vidés puis rechargés avec le seed (4 restaurants, 4 candidats à des étapes différentes, 4 CV, transcriptions).

**Règles de validation précisées (T3)**

- Débrief : tout champ non applicable au cas (décision non ; CDI avec fin ou heures ; CDD avec heures) est rejeté, pas ignoré. Les chaînes vides et null des formulaires valent « non renseigné ».
- Débrief : le contrat envoyé par le client est ignoré, celui de la base prime.
- Téléphone : format français (`0X XX XX XX XX` ou `+33`), stocké sans séparateurs.
- NIR : 15 chiffres + clé ; la Corse (2A/2B) est refusée, limite assumée.
- IBAN : modulo 97, tous pays acceptés.
- Salaire horaire : supérieur à 0, 100 € au plus, 2 décimales maximum (pas de contrôle du SMIC).
- Date de naissance : âge entre 16 et 100 ans.
- Rappel Slack : envoyé seulement si 0 < début − maintenant ≤ 2 h ; un essai déjà commencé n’est pas relancé.
- Citations : au moins 6 caractères après normalisation (espaces, casse, apostrophes typographiques) ; les accents restent significatifs.
- Message Slack : la durée affichée est la durée réelle restante (« dans 1h30 », « dans 45 min »), arrondie à la minute supérieure ; « en cours » si l’essai a déjà commencé (bouton démo). `&`, `<` et `>` sont échappés (pas de `@channel` injecté via un nom).
- Transitions : APPEL\_RH → ESSAI\_PLANIFIE est autorisée directement, car `validerEntretien` traverse ENTRETIEN\_FAIT dans une seule transaction. ENTRETIEN\_FAIT n'existe donc que via le seed ; `validerEntretien` l'accepte aussi comme point de départ (formulaire pré-rempli avec le rapport existant).
- Saisie de l'essai : deux champs `datetime-local` (heure de Paris, passage de minuit possible), convertis en UTC par `essaiSaisieSchema` ; l'essai reste modifiable (`modifierEssai`) tant que le statut est ESSAI\_PLANIFIE.
- Débrief négatif clôturé par RH : `motif_refus` = « Débrief négatif : » + explication du débrief. `refuser` exige un motif (≤ 500 car.), accessible aux deux rôles depuis tout état non final.
- Les services dont le schéma dépend de la base (`debrief.enregistrer`, `validation.validerRH`) reçoivent la saisie brute et la valident eux-mêmes ; une ZodError remonte jusqu'à `safeAction`.
- Transition en service : `server/services/transition.ts` (statut lu, graphe + rôle, UPDATE conditionnel) ; fiche inconnue → `INTROUVABLE`, statut déjà atteint ou course perdue → `DEJA_TRAITE`.
- Rôle simulé : cookie `role`, RH par défaut ; le sélecteur est un formulaire sans JavaScript.
- Rappel Slack (T8) : le cron ignore un essai dont le candidat n'est plus en ESSAI_PLANIFIE (refus, validation) ; l'envoi se fait après réservation de `rappel_envoye_at` (UPDATE conditionnel), libérée en cas d'échec avec `rappel_echec_at` horodaté (remis à NULL à l'envoi réussi ou si l'essai est modifié). Le bouton démo horodate `rappel_envoye_at` (le cron n'enverra plus de rappel pour cet essai) et, en cas d'échec Slack, `rappel_echec_at`. Webhook absent, timeout ou réponse non 2xx : `SLACK_INDISPONIBLE`.
- Fiche essai (T8) : aperçu du message Slack exact (durée calculée à l'affichage) et état du rappel : « Envoyé à 16:02 » (avec la date si autre jour), « Échec, nouvel essai au prochain passage », « Prévu vers 16:00 » (début − 2 h), « Prévu au prochain passage » (fenêtre ouverte), « Non envoyé : l'essai a déjà commencé ». Logique pure dans `domain/rappel.ts`.
- Droits : le rôle requis dépend de la destination (ENTRETIEN\_FAIT, ESSAI\_PLANIFIE, DEBRIEF\_FAIT : Terrain ; VALIDE\_RH : RH ; REFUSE : les deux).

**Cas limites transverses**

- Double clic ou deux testeurs : transition par UPDATE … WHERE statut = attendu ; 0 ligne → erreur « déjà traité ».
- Fuseau : stockage en timestamptz UTC, affichage et calculs avec la constante Europe/Paris (passage à l’heure d’été géré).
- Essai déjà passé : le débrief reste possible.

## 3. Architecture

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

## 4. Arborescence du code

Les dépendances vont dans un seul sens : app → server/services → (domain, server/integrations, server/repositories) ; repositories → server/db. `domain/` n’importe que Zod et reste pur, donc testable sans base ni réseau. Les tests sont à côté du fichier testé.

```
src/
  app/                              # UI + points d'entrée, logique minimale
    layout.tsx                      # en-tête, sélecteur de rôle, bandeau « Données fictives »
    page.tsx                        # → <CandidatList/>
    candidats/new/page.tsx          # → <CandidatForm/>
    candidats/[id]/page.tsx         # → <CandidatDetail/> (frise des 5 étapes)
    candidats/[id]/actions.ts       # server actions : Zod → service → revalidatePath
    candidats/actions.ts            # creerCandidat, setRole
    api/cron/reminders/route.ts     # GET, Bearer CRON_SECRET
    api/demo/reset/route.ts         # POST, réinitialisation
    api/health/route.ts             # GET, SELECT 1
  components/
    ui/                             # shadcn (button, card, badge, input, select, sheet…)
    candidat/                       # StepTimeline, RapportForm, DebriefForm, AdminForm, JsonPreview
  domain/                           # pur, testé unitairement (tests à côté du fichier)
    types/                          # enums + types écrits à la main : statut, role, contrat, poste, candidat
    statuts.ts                      # graphe des transitions (sans rôle), estFinal
    permissions.ts                  # rôle requis par destination, autoriserTransition(de, vers, role)
    schemas/                        # un schéma Zod par fichier
      candidat.ts rapport.ts essai.ts debrief.ts admin.ts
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
    integrations/                   # llm.ts, slack.ts, storage.ts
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

## 5. Flux détaillés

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

**F3 — Validation de l’entretien et essai** : `validerEntretien` → `rapportSchema` + `essaiSchema` (début futur, fin > début) → transaction : UPDATE entretiens.rapport, INSERT essais, UPDATE statut WHERE statut = ‘APPEL\_RH’ (0 ligne → `DEJA_TRAITE`) → `buildSkelloShift` renvoyé.

**F4 — Rappel** : route cron → contrôle du Bearer (sinon 401) → `rappels.service.envoyerDus()` → SELECT des essais dus → pour chacun, réservation puis `slack.post(buildSlackMessage)` ; échec → remise à NULL → log `{ envoyes, echecs }`. Le bouton de démo appelle `rappels.service.envoyer(id)` sans condition de fenêtre.

**F5 — Débrief** : `enregistrerDebrief` → `debriefSchema` (union discriminée sur `decision` ; la branche « oui » dépend du contrat du candidat, lu en base, jamais pris du client) + date début ≥ date d’essai → transaction INSERT + statut ESSAI\_PLANIFIE → DEBRIEF\_FAIT.

**F6 — Validation RH** : `validerRH` → débrief oui : `adminSchema` (NIR clé 97, IBAN mod 97), transaction INSERT infos\_admin + statut → VALIDE\_RH, puis `buildPayfitEmployee` (NIR et IBAN masqués à l’affichage) ; débrief non : statut → REFUSE, pas de payload.

**F7 — Réinitialisation** : POST `/api/demo/reset` → TRUNCATE des tables (CASCADE) → vidage du bucket → `seed()` → 200.

## 6. Contrats

Toutes les mutations passent par des server actions qui renvoient un `ActionResult` ; seules trois routes HTTP existent, pour le cron, la réinitialisation et le health check.

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: "VALIDATION" | "ROLE_INTERDIT" | "TRANSITION_INVALIDE" | "INTROUVABLE" | "DEJA_TRAITE" | "IA_INDISPONIBLE" | "QUOTA_IA" | "STORAGE" | "SLACK_INDISPONIBLE" | "INATTENDU"; message: string; fields?: Record<string, string> } }
```

**Server actions**

| Action | Rôle | Entrée | Sortie | Transition |
| --- | --- | --- | --- | --- |
| `setRole(role)` | tous | `"RH" \| "TERRAIN"` | cookie | — |
| `creerCandidat(formData)` | RH | fiche + CV | `{ id }` | → APPEL\_RH |
| `genererRapport(id, transcription)` | Terrain | texte 200–15 000 car. | rapport + alertes citations | aucune |
| `validerEntretien(id, rapport, essai)` | Terrain | rapport corrigé + début/fin (saisies brutes, Zod côté serveur) | — (la fiche relit le payload Skello en base) | APPEL\_RH ou ENTRETIEN\_FAIT → ESSAI\_PLANIFIE |
| `modifierEssai(id, essai)` | Terrain | début/fin | — | aucune (remet le rappel à NULL) |
| `envoyerRappelDemo(id)` | tous | — | `{ envoye: true }` ; erreur `SLACK_INDISPONIBLE` si Slack échoue | aucune |
| `enregistrerDebrief(id, debrief)` | Terrain | saisie brute ; le service lit contrat et essai en base puis applique l'union par contrat | — | → DEBRIEF\_FAIT |
| `validerRH(id, admin?)` | RH (même pour la clôture REFUSE) | infos admin brutes si oui, ignorées si non | — (la fiche relit le payload Payfit en base) | → VALIDE\_RH ou REFUSE |
| `refuser(id, motif)` | RH ou Terrain | motif | — | → REFUSE |

**Routes HTTP**

| Méthode et URL | Auth | Succès | Erreurs |
| --- | --- | --- | --- |
| GET `/api/cron/reminders` | `Authorization: Bearer $CRON_SECRET` | 200 `{ "envoyes": 1, "echecs": 0 }` | 401 |
| POST `/api/demo/reset` | aucune (confirmation côté UI) | 200 `{ "ok": true }` | 500 |
| GET `/api/health` | aucune | 200 `{ "db": "ok" }` | 503 |

Format d’erreur HTTP identique : `{ "ok": false, "error": { "code": "…", "message": "…" } }`.

**Rapport IA (schéma Zod partagé entre LLM et formulaire)**

```json
{ "points_forts": [{ "texte": "Expérience en brigade", "citation": "j'ai fait deux ans en brigade" }],
  "points_vigilance": [{ "texte": "Mobilité limitée", "citation": "pas de voiture" }],
  "experience": { "texte": "2 ans commis de cuisine", "citation": "…" },
  "disponibilites": { "texte": "non mentionné", "citation": null } }
```

**Payload Skello (affiché, non envoyé)**

```json
{ "skello_shift": { "site": "FUGA Bastille", "employee_name": "Inès Martin (essai)", "position": "Commis de cuisine",
  "starts_at": "2027-01-04T18:00:00+01:00", "ends_at": "2027-01-04T23:00:00+01:00", "note": "Essai candidat - CDD" } }
```

**Payload Payfit (affiché, non envoyé ; noms de champs à vérifier dans la doc Payfit ; `endDate` absent pour un CDI, `weeklyHours` ajouté pour un extra)**

```json
{ "payfit_employee": { "firstName": "Inès", "lastName": "Martin", "birthDate": "2001-04-12", "email": "…", "phone": "…",
  "address": "…", "socialSecurityNumber": "•••", "iban": "FR76 •••• 1234", "jobTitle": "Commis de cuisine",
  "contractType": "CDD", "startDate": "2027-01-05", "endDate": "2027-03-31", "hourlyRate": 12.5, "establishment": "FUGA Bastille" } }
```

**Message Slack**

```
⏰ Essai dans 1h30 — Inès Martin · Commis de cuisine (CDD) · FUGA Bastille · arrivée 18:00
```

## 7. Modèle de données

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

## 8. Erreurs, sécurité, tests, environnements, observabilité

**Erreurs**

- `DomainError(code, message)` est levée dans les services ; `safeAction()` la traduit en `ActionResult`. Une erreur Zod donne des messages par champ ; toute autre erreur est loggée en entier et l’utilisateur voit « Erreur inattendue ».
- Appels externes : LLM avec timeout 25 s et 1 retry sur 429/5xx ; Slack avec timeout 5 s, retry au passage suivant du cron ; Storage sans retry, message explicite.
- Routes HTTP : 400 validation, 401 secret cron, 403 rôle, 409 transition ou déjà traité, 502 service externe.

**Sécurité**

- Rôle en cookie, non sécurisé et assumé ; l’autorisation par transition est appliquée dans le service, pas seulement dans l’interface.
- Zod à chaque entrée ; requêtes Drizzle paramétrées ; aucun `dangerouslySetInnerHTML`, même pour le rapport IA.
- Secrets uniquement en variables Vercel, jamais `NEXT_PUBLIC_` : `GEMINI_API_KEY`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SLACK_WEBHOOK_URL`, `CRON_SECRET`.
- CV : bucket privé, contrôle des octets `%PDF`, URL signées de 5 min. NIR et IBAN masqués à l’affichage.
- Quota IA : 5 générations par candidat. Bandeau « Données fictives », aucune donnée réelle envoyée au LLM (offre gratuite).

**Tests (Vitest)**

- Convention : Arrange / Act / Assert, un comportement par test, tableaux `it.each` pour les cas voisins.
- Unitaires sur `domain/` : transitions (graphe) et rôles (permissions) séparément ; schémas débrief CDI/CDD/extra, bornes 0/49 h, fin avant début, NIR et IBAN invalides ; fenêtre 2h y compris le 28/03/2027 (heure d’été) ; payloads Skello/Payfit en snapshot ; citations présente, reformulée, différences d’espaces.
- Évaluation IA : `pnpm eval:rapport` passe les 3 transcriptions dans le vrai LLM et vérifie « non mentionné » sur le cas piège et 100 % des citations retrouvées. Le résultat est reporté dans la page de choix.
- Recette manuelle sur téléphone (critère « fini », section 10).
- Hors périmètre : intégration avec vraie base, Playwright.

**Environnements et livraison**

- GitHub public, Vercel relié à `main`, aperçu par pull request, Instant Rollback pour revenir en arrière.
- GitHub Actions : `pnpm lint && pnpm typecheck && pnpm test` à chaque push.
- Migrations : `drizzle-kit generate` en local, `drizzle-kit migrate` lancé à la main avant le push ; `pnpm db:seed`.
- `next.config` : `experimental.serverActions.bodySizeLimit = "3mb"` ; `maxDuration = 60` sur la page entretien.
- cron-job.org : `/api/cron/reminders` toutes les 5 min, `/api/health` en surveillance avec alerte e-mail.

**Observabilité**

- Logs JSON une ligne dans les logs Vercel : `{ evt, candidatId, ms, ok }` pour candidat\_cree, rapport\_genere, transition, rappel\_envoye, rappel\_echec, reset.
- `/api/health` (SELECT 1) et retour `{ envoyes, echecs }` du cron ; l’historique de cron-job.org sert de tableau de bord.

## 9. Hypothèses, risques, questions ouvertes

**Hypothèses à valider**

- Le budget retenu est celui du mail (environ 4 h) ; le PDF annonce 4 à 6 h.
- Les « quatre personnes » du sujet sont RH, manager, chef et l’équipe ops destinataire du Slack.
- Les noms de champs Payfit et Skello sont inventés : à aligner sur leur documentation si le temps le permet.
- L’offre gratuite de Gemini peut réutiliser les contenus envoyés : acceptable uniquement parce que les données sont fictives.
- Vercel Hobby limite ses propres crons à un passage par jour (d’où cron-job.org) : à vérifier au déploiement.

**Risques**

| Risque | Effet | Parade |
| --- | --- | --- |
| Quota Gemini épuisé par les testeurs | rapport IA indisponible en démo | limite de 5 par candidat, saisie manuelle possible, seed avec rapports déjà générés |
| Next.js hors de la stack habituelle | temps de débogage (client/serveur) | actions minces, logique dans `domain/` et `server/` |
| Supabase gratuit en pause après inactivité | lien mort lundi | ouvrir l’app à 8h et vérifier `/api/health` |
| Données abîmées par plusieurs testeurs | démo incohérente | bouton Réinitialiser avant la démo |
| Décalage horaire | rappel envoyé à la mauvaise heure | UTC en base, Europe/Paris en constante, test sur l’heure d’été |
| Dépassement des 4 h | parcours incomplet | ordre des tickets : bout en bout d’abord, IA et Slack ensuite, bonus en dernier |

**Questions ouvertes (à poser si besoin, sinon hypothèse ci-dessus)**

- Faut-il un canal Slack par restaurant ?
- Les extras ont-ils un taux horaire ou un forfait par service ?

**Page de choix (à rédiger à la fin, une page)** : choix techniques et exclusions ; vérification de l’IA (citations vérifiées par le code, cas piège, évaluation sur fixtures, correction humaine, version brute conservée) et du code (tests sur `domain/`, CI, relecture) ; branchement réel de Skello et Payfit (API, OAuth, webhooks, idempotence, file de retry) ; deux semaines de plus (auth réelle, audio, canal par restaurant, chiffrement, purge RGPD, Playwright).

## 10. Tickets ordonnés

L’ordre fait marcher le parcours de bout en bout avant d’ajouter l’IA et Slack ; un ticket non fini n’en bloque aucun autre après le T3. Estimation totale : environ 4 h 30, bonus exclu.

| # | Ticket | Fini quand | Estimation |
| --- | --- | --- | --- |
| T1 | Socle : Next.js, Tailwind, shadcn, Drizzle, Supabase, déploiement Vercel vide, CI | URL Vercel en ligne, CI verte | 30 min |
| T2 | Schéma, migration, seed (4 restaurants, 4 candidats, 4 CV) | `pnpm db:seed` remplit la base et le bucket | 25 min |
| T3 | `domain/` : statuts, schémas Zod, dates, payloads, citations + tests | `pnpm test` vert sur tous les cas de la section 8 | 40 min |
| T4 | Liste, création de fiche avec CV, sélecteur de rôle, frise des étapes | US1 OK sur téléphone | 35 min |
| T5 | Entretien en saisie manuelle + planification + modification de l'essai + payload Skello | US2 OK sans IA | 25 min |
| T6 | Débrief conditionnel + validation RH + formulaire admin + payload Payfit (bouton copier) + refus | US4, US5 et refus OK : parcours complet sans IA ni Slack | 40 min |
| T7 | Rapport IA : `llm.ts`, prompt, vérification des citations, quota, repli manuel | US2 complet, cas piège « non mentionné » | 35 min |
| T8 | Slack : webhook, service rappels, route cron, cron-job.org, bouton démo | message reçu sur le Slack de test, pas de doublon | 25 min |
| T9 | Réinitialisation, health, logs, `eval-rapport`, README | US6 OK, `/api/health` 200 | 20 min |
| T10 | Recette sur téléphone + page de choix + mail de rendu | parcours complet en moins de 5 min sans erreur, page d’une page envoyée | 30 min |
| Bonus | Upload audio + transcription | uniquement si T1–T10 finis | — |

**Définition globale de « fini »** : sur téléphone, en moins de 5 minutes et sans erreur, enchaîner création → transcription → rapport IA corrigé → date d’essai → Slack reçu → débrief extra → validation RH → JSON Payfit.

**Lundi matin** : ouvrir l’app à 8h, vérifier `/api/health`, réinitialiser la démo, tester un rappel Slack.
