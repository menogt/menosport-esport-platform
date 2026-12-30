import { gameSlugFor } from "@shared/games";

/**
 * Gameplay clips. These are original scenes made for Meno Arena, one per style of
 * game, so they carry no publisher footage. To use real recordings, replace the
 * files of the same name in client/public/clips (see its README for sizes).
 */
export type ClipName = "zone" | "hold" | "lane" | "point";

const BY_GAME: Record<string, ClipName> = {
  "mobile-legends": "lane",
  valorant: "hold",
  "free-fire": "zone",
  "cod-mobile": "point",
};

export const clipForGame = (game: string | null | undefined): ClipName | null => BY_GAME[gameSlugFor(game) ?? ""] ?? null;

export const clipSources = (name: ClipName, small = false) => {
  const base = `/clips/${name}${small ? "-sm" : ""}`;
  return [
    { src: `${base}.webm`, type: 'video/webm; codecs="av01.0.04M.08"' },
    { src: `${base}.mp4`, type: "video/mp4" },
  ];
};

export const clipPoster = (name: ClipName) => `/clips/${name}.webp`;
