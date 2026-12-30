import { useEffect, useRef, useState } from "react";
import { reducedMotion, whenUncovered } from "@/fx/motion";
import { clipPoster, clipSources, type ClipName } from "@/lib/clips";
import { cn } from "@/lib/utils";

const saveData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/**
 * A muted looping gameplay clip. Only its still is loaded until it comes near the
 * screen, it pauses when it leaves, and it stays a still for visitors who asked
 * for less motion or less data. `play="hover"` waits for the pointer.
 */
export function Clip({ name, small = false, play = "visible", className }: { name: ClipName; small?: boolean; play?: "visible" | "hover"; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || reducedMotion() || saveData()) return;
    const start = () => { setLoad(true); void video.play().catch(() => undefined); };
    if (play === "hover") {
      const host = video.closest<HTMLElement>(".field-host") ?? video;
      const halt = () => video.pause();
      host.addEventListener("pointerenter", start);
      host.addEventListener("focusin", start);
      host.addEventListener("pointerleave", halt);
      return () => { host.removeEventListener("pointerenter", start); host.removeEventListener("focusin", start); host.removeEventListener("pointerleave", halt); };
    }
    const observer = new IntersectionObserver(([entry]) => (entry!.isIntersecting ? start() : video.pause()), { rootMargin: "25% 25%" });
    // Not while the intro is still loading its own clips.
    const cancel = whenUncovered(() => observer.observe(video));
    return () => { cancel(); observer.disconnect(); };
  }, [play]);

  // Sources mount after the element, so the browser has to be told to look again.
  useEffect(() => {
    if (!load || !ref.current) return;
    ref.current.load();
    void ref.current.play().catch(() => undefined);
  }, [load]);

  return (
    <video ref={ref} className={cn("clip", className)} poster={clipPoster(name)} muted loop playsInline preload="none" tabIndex={-1} aria-hidden="true">
      {load && clipSources(name, small).map(source => <source key={source.src} {...source} />)}
    </video>
  );
}
