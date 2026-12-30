# Arena motion handoff, 30 December 2026

For whoever works on Meno Arena next. It covers the animation release: what was added, how it is built, and what is still open.

## Where things are

- Live site: https://meno-arena.vercel.app. `menoarena.vercel.app`, without the dash, forwards there.
- Working copy: `G:\Menaka\Web\meno arena live`. Every push to `main` goes live through Vercel.
- Documents: this folder. The task list from the first build is in `documents/planning/todo.md`.

## To do

1. Run `documents/sql/2026-12-30-run-in-supabase.sql` in Supabase. This is required.
2. Check that both live addresses open after each release.
3. Move the Vercel server close to the database. It runs in Washington today, so the first data on each page arrives late for visitors in Asia. It needs the Supabase region, then one line in `vercel.json`.
4. Two older tests fail in `server/phase2.behavior.test.ts` (dashboard profile refresh, dispute through the admin path). They failed before this work too.

## What was added

| Where | What happens |
| --- | --- |
| Before the homepage | Four gameplay clips open as bracket slots, two win, the last one fills the screen and parts into the site. Once per visit, with a skip button |
| Homepage | Layered parallax in the hero, a sideways run through the game worlds, a tournament path that lights up as you scroll |
| Bracket | Opens from the final outwards, turns each match over, then runs every winner back to the middle. "Play it again" repeats it |
| A match in the bracket | A split-screen pop-up with both teams |
| Page changes | Two halves close on a slanted seam and part on the next page |
| Actions | Full-screen moments for registering, checking in, the draw, going live, victory, defeat, invites, new teams and clans, and orders. Sparks for smaller ones such as follow and like |
| Lists and cards | Dealt from a deck, tilt under the pointer, clips play on game cards |

## How it is built

All effects are in `client/src/fx`:

| File | Use it for |
| --- | --- |
| `moments.ts` | `celebrate({ tone, title, detail })`, a full-screen moment. Tones: `win`, `join`, `lock`, `live`, `loss` |
| `particles.ts` | `fx.burst(x, y)`, `fx.from(element)`, `fx.fromPress()`, bracket-shaped sparks |
| `bracketPlay.ts` | The bracket opening. The layout itself is in `components/BracketView.tsx` |
| `DealGrid.tsx`, `deal.ts` | Lists that are dealt out |
| `SliceText.tsx`, `CountUp.tsx` | Headings and numbers |
| `wipe.tsx` | The page change |
| `motion.ts` | Shared helpers: reduced motion, "run when seen", waiting for the intro or page change to finish |
| `fx.css` | The styles for all of these |

The intro is written directly in `client/index.html` so that it starts before the rest of the site has loaded. For the same reason the build moves the stylesheet to the end of the page (`stylesAfterIntro` in `vite.config.ts`), the fonts load without blocking, and the app script has low priority. The intro shows small stills first and cuts to each clip when it arrives, so a slow connection still sees all four slots. Only the winning clip is worth waiting for there. The clips are described in `client/public/clips/README.md`, including how to swap in your own recordings.

Rules to keep:

- Visitors who ask their device for reduced motion get the finished state, with no intro and no moments. Check new effects with that setting on.
- Nothing flashes more than three times a second.
- Animate `transform`, `opacity` and `clip-path` only.
- Moves inside the dashboard are instant on purpose, because people make them many times a day.
- Colours: see the [logo and night look handoff](2026-12-30-logo-and-night-look.md), which replaced the ones from this release.

## Checked on this release

- Type check clean. Tests: see the two known failures above.
- Public pages on desktop and phone sizes: no errors, no sideways scrolling, also with reduced motion.
- Brackets with 4, 8, 11, 16 and 32 teams, double elimination and round robin.
- Register, check in, draw, victory, defeat, accept an invite, buy and follow, with the server's answers simulated.
- On a 150 KB/s connection the logo shows after 0.5 seconds, gameplay after 1.6, and the intro is done after 5.5. On far slower lines the slots keep their stills and the button reads "Loading the site".

Not checked: a real sign-in with real data, and real phones. Both need a person.

## Run it

```bash
npx pnpm@9.15.9 install
npx pnpm@9.15.9 dev      # http://localhost:3000, with demo data unless .env has the service key
npx pnpm@9.15.9 check    # types
npx pnpm@9.15.9 test
npx pnpm@9.15.9 build
```
