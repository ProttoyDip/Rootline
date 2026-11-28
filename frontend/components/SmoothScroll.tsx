"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import "lenis/dist/lenis.css";
import { useEffect } from "react";
import { CRISIS_PATHS, usePauseMotion } from "@/lib/motion-pref";

/**
 * Smooth wheel scrolling (Lenis). Phones keep their own touch scrolling (Lenis leaves touch alone by default).
 * Off with reduced motion or Pause motion. Inner scroll areas scroll natively, and while a
 * dialog locks the page (body overflow hidden) the smooth scroll holds still too.
 * Rootline: fine pointers only, and never on crisis screens.
 */
export function SmoothScroll() {
  const { paused } = usePauseMotion();
  const screen = "/" + (usePathname().split("/")[2] ?? "");
  useEffect(() => {
    if (paused || CRISIS_PATHS.includes(screen) || !window.matchMedia("(pointer: fine)").matches) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      anchors: true, // Lenis honours scroll-padding-top and each section's scroll-margin, as a native jump does
      allowNestedScroll: true,
      prevent: (node) => !!node.closest("[role=dialog]"),
    });
    const sync = () => (document.body.style.overflow === "hidden" ? lenis.stop() : lenis.start());
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    return () => { mo.disconnect(); lenis.destroy(); };
  }, [paused, screen]);
  return null;
}
