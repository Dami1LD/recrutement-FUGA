# Produit : périmètre, rôles, user stories, règles métier

## Résumé

Un module web mobile-first suit un candidat FUGA (salle ou cuisine, CDI/CDD/extra) de l’appel RH à la fiche Payfit, en un parcours simple qui marche de bout en bout.

**Utilisateurs et rôles** (sans authentification, sélecteur de rôle en en-tête, rôle en cookie, contrôlé côté serveur) :

- **RH** : crée la fiche (étape 1), valide et saisit l’administratif (étape 5).
- **Terrain** (manager ou chef) : transcription d’entretien, rapport IA, date d’essai (étape 2), débrief (étape 4).
- **Équipe ops du restaurant** : reçoit le rappel Slack (étape 3), aucune action dans le module.

**Inclus**

- Fiche candidat avec CV PDF, restaurant, poste, contrat, notes.
- Transcription de l’entretien : texte collé, enregistrement dans l’app (15 min max) ou fichier audio importé, transcrit par Gemini (étiquettes Recruteur / Candidat), à relire avant de générer.
- Rapport IA depuis une transcription texte (Gemini Flash gratuit), modifiable avant enregistrement, avec citations vérifiées par le code.
- Planification de l’essai, payload Skello affiché.
- Rappel Slack réel (webhook de test) 2h avant, via cron externe, plus bouton de démo.
- Débrief conditionnel au contrat (Zod).
- Validation RH avec formulaire administratif complet et bloquant, payload Payfit affiché.
- Statut REFUSE possible à toute étape, seed de démo et bouton Réinitialiser.

**Exclus (volontairement)**

- Authentification réelle, stockage de l’audio, analyse IA du CV.
- Audio : pause, réécoute, entretiens de plus de 15 min, visio / téléphone, transcription en direct.
- Connexion réelle à Skello et Payfit, un canal Slack par restaurant.
- Chiffrement au repos du NIR et de l’IBAN, purge RGPD automatique, tests end-to-end automatisés.

## User stories et règles métier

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
- Given le rôle Terrain et un candidat en APPEL\_RH, When je coche « Le candidat est informé de l’enregistrement et d’accord », Then les boutons « Enregistrer » et « Importer un fichier » s’activent (inactifs sinon ; l’accord n’est pas stocké).
- Given un enregistrement en cours, Then un chrono s’affiche, une alerte apparaît à 14 min et l’arrêt est automatique à 15 min, suivi de la transcription comme à l’arrêt manuel.
- Given une transcription réussie, Then le texte s’ajoute à la suite du champ après une ligne vide, étiqueté « Recruteur : » / « Candidat : », avec « Transcription automatique : relisez avant de générer. »
- Given un échec de transcription, Then l’audio reste en mémoire avec « Réessayer » et « Télécharger l’audio » ; il est libéré après succès ou nouvel audio. Un audio de plus de 3,8 Mo n’est pas envoyé (message, téléchargement possible).
- Given Gemini indisponible (503, timeout) et `GROQ_API_KEY` définie, Then la transcription passe par Whisper, sans étiquettes Recruteur / Candidat.
- Given un fichier importé sans type MIME (mobile), Then le format est déduit de l’extension (m4a, mp3, wav, webm, ogg, aac, flac) ; sinon message « Format audio non pris en charge ».
- Given une transcription, Then elle consomme 1 appel du plafond global (20/jour, 5/min) mais pas le quota de 5 générations du candidat ; seuls le rôle Terrain et le statut APPEL\_RH sont autorisés (contrôle serveur). Le collage manuel reste toujours possible.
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

**Règles de validation précisées**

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
- Rappel Slack : le cron ignore un essai dont le candidat n'est plus en ESSAI_PLANIFIE (refus, validation) ; l'envoi se fait après réservation de `rappel_envoye_at` (UPDATE conditionnel), libérée en cas d'échec avec `rappel_echec_at` horodaté (remis à NULL à l'envoi réussi ou si l'essai est modifié). Le bouton démo horodate `rappel_envoye_at` (le cron n'enverra plus de rappel pour cet essai) et, en cas d'échec Slack, `rappel_echec_at`. Webhook absent, timeout ou réponse non 2xx : `SLACK_INDISPONIBLE`.
- Fiche essai : aperçu du message Slack exact (durée calculée à l'affichage) et état du rappel : « Envoyé à 16:02 » (avec la date si autre jour), « Échec, nouvel essai au prochain passage », « Prévu vers 16:00 » (début − 2 h), « Prévu au prochain passage » (fenêtre ouverte), « Non envoyé : l'essai a déjà commencé ». Logique pure dans `domain/rappel.ts`.
- Droits : le rôle requis dépend de la destination (ENTRETIEN\_FAIT, ESSAI\_PLANIFIE, DEBRIEF\_FAIT : Terrain ; VALIDE\_RH : RH ; REFUSE : les deux).

**Cas limites transverses**

- Double clic ou deux testeurs : transition par UPDATE … WHERE statut = attendu ; 0 ligne → erreur « déjà traité ».
- Fuseau : stockage en timestamptz UTC, affichage et calculs avec la constante Europe/Paris (passage à l’heure d’été géré).
- Essai déjà passé : le débrief reste possible.

