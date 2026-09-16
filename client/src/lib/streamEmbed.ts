/**
 * Turn a public stream URL (Twitch channel, YouTube watch/live/short link) into
 * an embeddable player URL. Returns null for anything we cannot embed safely,
 * in which case callers should fall back to an external link.
 */
export function streamEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const parent = typeof window !== "undefined" ? window.location.hostname : "localhost";

    if (host === "twitch.tv" || host.endsWith(".twitch.tv")) {
      const [first, second] = parsed.pathname.split("/").filter(Boolean);
      if (first === "videos" && second) return `https://player.twitch.tv/?video=v${encodeURIComponent(second)}&parent=${parent}&autoplay=false`;
      if (first) return `https://player.twitch.tv/?channel=${encodeURIComponent(first)}&parent=${parent}&muted=true`;
      return null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const video = parsed.searchParams.get("v");
      if (video) return `https://www.youtube.com/embed/${encodeURIComponent(video)}`;
      const live = parsed.pathname.match(/^\/(?:live|shorts|embed)\/([^/?]+)/);
      if (live) return `https://www.youtube.com/embed/${encodeURIComponent(live[1])}`;
      return null;
    }
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
    }
    return null;
  } catch {
    return null;
  }
}
