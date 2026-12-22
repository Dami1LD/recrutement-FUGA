# Contrats : actions, routes, payloads

## Contrats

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
| `transcrireAudio(id, formData)` | Terrain | `FormData { audio }` : enregistrement ou fichier importé, ≤ 3,8 Mo, webm / mp4 (m4a) / ogg / mp3 / wav / aac / flac | `{ texte }` ; erreurs `VALIDATION` (audio vide, trop gros, format), `QUOTA_IA`, `IA_INDISPONIBLE` | aucune (statut APPEL\_RH exigé, 1 appel du plafond global, pas le quota par candidat) |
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
| GET `/api/health` | aucune | 200 `{ ok, region, db, storage }` (chaque dépendance : `{ ok, ms, erreur? }`) | 503 si base ou stockage KO |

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
