import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation } from "wouter";
import { resetScroll } from "@/components/SmoothScrollProvider";

/** Starts each newly opened page at the top. Back and forward keep the browser's own scroll position. */
export default function ScrollToTop() {
  const [location] = useLocation();
  const viaHistory = useRef(true);

  useEffect(() => {
    const onPop = () => { viaHistory.current = true; };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (!viaHistory.current && !window.location.hash) resetScroll();
    viaHistory.current = false;
  }, [location]);

  return null;
}
