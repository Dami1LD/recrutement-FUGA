# FUGA – Suivi candidats

Module web mobile-first qui suit un candidat (salle ou cuisine, CDI/CDD/extra) de l'appel RH à la fiche Payfit : fiche et CV, rapport d'entretien IA avec citations vérifiées, essai et rappel Slack, débrief, validation administrative. Skello et Payfit ne sont jamais appelés : les payloads sont affichés. Données fictives uniquement.

Stack : Next.js (App Router) · Supabase (Postgres + Storage) · Drizzle · Zod · Gemini via Vercel AI SDK · Tailwind + shadcn/ui · Vitest.

## Documentation

| Document | Contenu |
| --- | --- |
| [docs/choix.md](docs/choix.md) | Page de choix : choix fonctionnels et techniques, exclusions |
| [docs/produit.md](docs/produit.md) | Périmètre, rôles, user stories, règles métier |
| [docs/architecture.md](docs/architecture.md) | Architecture, arborescence, conventions, flux détaillés |
| [docs/contrats.md](docs/contrats.md) | Server actions, routes HTTP, payloads, format d'erreur |
| [docs/donnees.md](docs/donnees.md) | Modèle de données, contraintes, index, seed |
| [docs/exploitation.md](docs/exploitation.md) | Erreurs, sécurité, tests, livraison, observabilité |

Les règles métier font foi dans [docs/produit.md](docs/produit.md) ; mettre à jour le document concerné quand le code change.

## Démarrage

```bash
pnpm install
cp .env.example .env.local   # renseigner les variables
pnpm db:migrate              # migrations Drizzle
pnpm db:seed                 # données de démo (base + bucket)
pnpm dev
```

## Variables d'environnement

Serveur uniquement, jamais `NEXT_PUBLIC_`. Voir [.env.example](.env.example).

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Pooler Supabase en mode transaction (port 6543) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Stockage des CV |
| `GEMINI_API_KEY` | Rapport IA et transcription audio |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | Optionnels : modèle principal et de secours |
| `GROQ_API_KEY` | Optionnelle : repli Groq (rapport et transcription audio) quand Gemini échoue |
| `GROQ_MODEL`, `GROQ_WHISPER_MODEL` | Optionnels : modèles Groq du rapport et de la transcription |
| `SLACK_WEBHOOK_URL` | Webhook du canal de test |
| `CRON_SECRET` | Bearer attendu par `/api/cron/reminders` |

## Scripts

| Commande | Action |
| --- | --- |
| `pnpm dev` / `build` / `start` | Serveur Next.js |
| `pnpm lint` · `pnpm typecheck` · `pnpm test` | Contrôles (aussi lancés par la CI) |
| `pnpm db:generate` · `pnpm db:migrate` | Migrations Drizzle |
| `pnpm db:seed` | Seed de démo |

