# Logo and night look handoff, 30 December 2026

For whoever works on Meno Arena next. It covers the new logo and the change from bright, flat colours to a dark arena. How the animations work has not changed: see the [arena motion handoff](2026-12-30-arena-motion.md).

## What changed

- **Logo.** A steel gladiator's mask that is also an M, with lit amber eyes, and lettering drawn for it. Files and rules are in [documents/brand](../brand).
- **Colour.** Surfaces are near black. Colour arrives as light, from an edge, along a wire or out of a clip. No large area is painted in one flat colour.
- **Type.** Headlines are Big Shoulders Display in capitals. Text and labels are Onest in normal case. The site serves both fonts itself, so nothing is loaded from Google any more.
- **Corners** are cut instead of rounded.
- **Clips.** All four gameplay scenes were filmed again at night. They are now also the pictures on game posters, tournament cards, media cards and the player card.
- **Closing section** of the homepage: the mask stands in the dark behind the empty slot, and its eyes light up when the slot locks.

## Where things are

| To change | Go to |
| --- | --- |
| Colours, fonts, corner sizes | The top of `client/src/index.css` |
| Cut corners | "Cut corners" at the end of the same file. Browsers without `corner-shape` show small square corners instead |
| The light of each game | `client/src/lib/gameTheme.ts` |
| The picture of a game | `client/src/components/arena/GameArt.tsx`. A game without a clip falls back to its diagram |
| The logo on the site | `client/src/components/Logo.tsx` |
| The look of the clips | The `LOOK` table in `scripts/clips/page.html`, then film and encode as described in `client/public/clips/README.md` |

## Rules to keep

- Amber marks winners and the main action, blue is the home side, red is the away side and live, green is joining.
- One amber button per view. If everything glows, nothing does.
- Avoid fine repeating patterns on things that move. They made the match pop-up stutter on a slow computer.
