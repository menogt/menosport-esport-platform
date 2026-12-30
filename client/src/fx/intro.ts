import { useEffect, useState } from "react";

declare global {
  interface Window {
    /** Set by the inline intro in client/index.html once it is over, or when it does not run. */
    __introDone?: boolean;
    __arenaReady?: boolean;
  }
}

/** Tells the intro that the page behind it is drawn and can be shown. */
export function useReportReady() {
  useEffect(() => {
    window.__arenaReady = true;
    window.dispatchEvent(new Event("arena:ready"));
  }, []);
}

/** False while the intro covers the page, so the page's own opening can wait for it. */
export function useIntroDone() {
  const [done, setDone] = useState(() => window.__introDone !== false && window.__introDone !== undefined);
  useEffect(() => {
    if (done) return;
    const finish = () => setDone(true);
    if (window.__introDone) return finish();
    window.addEventListener("arena:intro-done", finish);
    return () => window.removeEventListener("arena:intro-done", finish);
  }, [done]);
  return done;
}
