# Page de choix

Module de suivi des candidats FUGA, de l'appel RH à la fiche Payfit. Détails : [produit](produit.md), [architecture](architecture.md).

## Choix fonctionnels

- **Parcours linéaire, sans retour arrière** : appel RH → entretien → essai → débrief → validation RH. Un refus (motif obligatoire) reste possible à tout moment. Une seule étape modifiable à la fois : pas d'état incohérent.
- **Deux rôles simulés** (RH, Terrain) sans authentification. Les droits sont contrôlés côté serveur, pas seulement dans l'interface.
- **L'humain décide, l'IA propose** : le rapport généré est un brouillon à corriger. Les versions brute et corrigée sont conservées.
- **Débrief adapté au contrat** (CDI, CDD, extra) : une information qui n'a pas lieu d'être est refusée, pas ignorée.
- **Administratif bloquant** : pas de fiche Payfit sans numéro de sécurité sociale et IBAN valides.
- **Démo autonome** : données de démonstration, rappel Slack déclenchable à la main, bandeau « données fictives ».

## Choix techniques

- **Monolithe Next.js sur Vercel** : un seul déploiement pour l'interface et le serveur. Pas de décalage entre front et back, pas de serveur qui s'endort.
- **Supabase** pour la base et les CV (stockage privé) : un seul compte, gratuit.
- **Règles métier isolées** dans un module pur, sans base ni réseau : faciles à tester et à relire.
- **Rappel Slack par un cron externe** toutes les 5 min, car le cron gratuit de Vercel ne passe qu'une fois par jour. Un index en base cible uniquement les essais à rappeler, et une réservation évite tout doublon d'envoi.
- **Heures** : stockées en UTC, affichées à l'heure de Paris, y compris au changement d'heure.
- **Règles critiques doublées** : contrôlées par l'application et par la base.
- **IA via Gemini (offre gratuite)**, derrière une couche qui permet de changer de fournisseur ; repli sur Groq (gratuit, si `GROQ_API_KEY`) ou sur un modèle Gemini de secours si le principal échoue. L’audio d’entretien est transcrit puis oublié : jamais stocké.

## Vérifier l'IA

- Chaque point du rapport cite la transcription ; le code vérifie que la citation existe, sinon alerte ⚠️.
- Information absente : « non mentionné », jamais d'invention.
- Si l'IA est indisponible ou plafonnée, saisie manuelle.

## Exclus volontairement

- **Branchement réel de Skello et Payfit** : les données sont préparées et affichées, jamais envoyées. Un vrai branchement demande l'authentification des API, un contrôle anti-doublon et une reprise en cas d'échec.
- Authentification réelle, audio, analyse IA du CV, un canal Slack par restaurant.
- Chiffrement du NIR et de l'IBAN, purge RGPD, tests de bout en bout.
