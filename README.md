# Meno Arena

An esports tournament platform: sign-ups, brackets, match rooms, teams, clans, media, a store and an admin console.

Live site: https://meno-arena.vercel.app

## Run it

You need Node.js 22.13 or newer.

```bash
npx pnpm@9.15.9 install
npx pnpm@9.15.9 dev
```

Open http://localhost:3000. Without database settings the site shows built-in demo data. To use a real database, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in a `.env` file, which Git ignores.

| Command | What it does |
| --- | --- |
| `pnpm check` | Checks the types |
| `pnpm test` | Runs the tests |
| `pnpm build` | Builds the site and the server function |
| `pnpm seed` | Loads demo data into the database. Not for the live one |

## Where things are

| Folder | Contents |
| --- | --- |
| `client/src/pages` | One file per page |
| `client/src/components` | Shared parts, such as the bracket and the cards |
| `client/src/fx` | Animations and effects |
| `client/public/clips` | Gameplay clips |
| `server` | The API: routers, domain rules and the bracket engine |
| `shared` | Types and game lists used by both sides |
| `supabase/migrations` | Database changes, in order |
| `scripts` | Seeding, the clip tools and build checks |
| `documents` | Handoffs, SQL to run, release notes and planning |

Every push to `main` is published by Vercel. Start with the newest file in [documents/handoffs](documents/handoffs).
