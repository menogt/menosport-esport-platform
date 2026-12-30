# Gameplay clips

Four short clips, one per style of game. They are original scenes made for Meno Arena, not recordings of the real games, so no publisher owns any of the footage.

The stills are also the pictures on game posters, tournament cards and media cards, so they should look good on their own: dark, one clear subject, no bright flash across the middle.

| Clip | Style | Used for |
| --- | --- | --- |
| `zone` | Battle royale | Free Fire, the end of the intro, the homepage background |
| `hold` | Tactical shooter | Valorant, the sign-in page |
| `lane` | Five on five arena | Mobile Legends |
| `point` | Objective shooter | Call of Duty: Mobile |

Each clip has six files: `name.webm` and `name.mp4` (960 × 540, 30 frames a second), `name-sm.webm` and `name-sm.mp4` (480 × 270, 24 frames a second, used by the intro), and two stills, `name.webp` (640 × 360) and `name-sm.webp` (480 × 270, what the intro shows until the clip has arrived).

## Use your own recordings

You need [ffmpeg](https://ffmpeg.org/) installed. From the project folder:

```bash
node scripts/clips/encode.mjs zone "my recording.mp4" 12
```

This takes 3.5 seconds starting at second 12 and replaces all six `zone` files. No code changes are needed. The still is taken from the first frame. To pick a better one, add the length and the second to take it from:

```bash
node scripts/clips/encode.mjs zone "my recording.mp4" 12 3.5 14.2
```

- Keep each `-sm.webm` file under about 100 KB. The intro loads them before the site itself, and slow connections feel every extra kilobyte.
- Pick a moment with one clear action near the middle of the picture. The sides are cropped on phones.
- Check the game publisher's rules on using footage before publishing a real recording.

## Change the original scenes

The scenes live in `scripts/clips/scenes`. In `scripts/clips`, run `npm install`, then `node render.mjs peek zone` for a quick look, or `node render.mjs film zone` for the full video in `scripts/clips/out`. Then run `encode.mjs` on that video.
