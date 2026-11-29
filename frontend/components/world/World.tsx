"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { World } from "./engine";
import { CHAT_CONFIG, entityTargets, type EntityState, type WorldConfig } from "./entity";
import { usePauseMotion, motionAllowed } from "@/lib/motion-pref";

/** False on the server and during hydration: the canvas is never in the server HTML. */
const useClient = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** Phones keep the still CSS light: the shader cost them the landing page's speed budget (DESIGN.md). */
const onPhone = () => window.matchMedia("(max-width: 767px)").matches;

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => { mo.disconnect(); mq.removeEventListener("change", cb); };
}
/**
 * The paper the light sits on decides. The landing page stays light while the system is dark (.landing-light),
 * so the document's own colour would put dark light behind dark text.
 */
function isDark(): boolean {
  const page = document.querySelector(".landing-light") ?? document.body;
  const n = parseInt(getComputedStyle(page).getPropertyValue("--paper").trim().slice(1), 16);
  return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) < 384;
}

/**
 * A slow light behind a section. The engine and shader load after idle, the canvas exists only near the
 * viewport (browsers cap live WebGL contexts), and the loop stops when off screen, hidden or paused.
 */
export function ClothWorld({ config, darkConfig, className = "" }: { config: WorldConfig; darkConfig?: WorldConfig; className?: string }) {
  const { paused } = usePauseMotion();
  const client = useClient();
  const dark = useSyncExternalStore(subscribeTheme, isDark, () => false);
  const active = dark && darkConfig ? darkConfig : config;
  const ref = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [gen, setGen] = useState(0); // a new canvas after each teardown: a lost context cannot be reused

  useEffect(() => {
    const canvas = ref.current;
    if (!client || paused || !canvas) return;
    let w: World | null = null, near = false, create: typeof import("./engine").createWorld | null = null, dead = false;
    const sync = () => w?.setRunning(near && document.visibilityState === "visible" && motionAllowed());
    const build = () => {
      if (w || !create || !near) return;
      w = create(canvas, active, false);
      if (w) { setOn(true); sync(); }
    };
    const drop = () => { w?.destroy(); w = null; };
    const io = new IntersectionObserver(([e]) => {
      near = !!e?.isIntersecting;
      if (near) build();
      else if (w) { drop(); setOn(false); setGen((g) => g + 1); }
    }, { rootMargin: "300px 0px" });
    io.observe(canvas);
    const start = () => { void import("./engine").then((m) => { if (!dead) { create = m.createWorld; build(); } }); };
    // requestIdleCallback where it exists (not Safari): the h1 stays the LCP
    if (onPhone()) return () => io.disconnect();
    const idle = typeof requestIdleCallback === "function" ? requestIdleCallback(start, { timeout: 2500 }) : Number(setTimeout(start, 1200));
    const onMove = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); w?.pointer(e.clientX - r.left, e.clientY - r.top); };
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      dead = true;
      if (typeof cancelIdleCallback === "function") cancelIdleCallback(idle);
      clearTimeout(idle);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
      drop();
      setOn(false);
    };
  }, [client, paused, active, gen]);

  // The CSS fallback: the same colours as a still gradient. It is what paused, phone-capped and no-WebGL readers see.
  return (
    <div aria-hidden data-world={on && !paused ? "live" : "still"} data-tone={dark ? "dark" : "light"} className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={{ background: `radial-gradient(120% 90% at 20% 0%, ${active.colorB}, ${active.bgColor} 65%)` }}>
      {client && !paused && (
        <canvas key={`${dark ? "d" : "l"}-${gen}`} ref={ref} className="absolute inset-0 h-full w-full transition-opacity duration-700" style={{ opacity: on ? 1 : 0 }} />
      )}
    </div>
  );
}

/** The calm light behind Ask, steered by what the page is doing. Decorative: every state also has words. */
export function HelperWorld({ state }: { state: EntityState }) {
  const { paused } = usePauseMotion();
  const client = useClient();
  const ref = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const stateRef = useRef(state);

  useEffect(() => {
    const canvas = ref.current;
    if (!client || paused || !canvas) return;
    let dead = false;
    void import("./engine").then((m) => {
      if (dead) return;
      const w = m.createWorld(canvas, CHAT_CONFIG, true);
      world.current = w;
      if (!w) return;
      w.setBand({ x: 0, y: 0, w: canvas.clientWidth, h: canvas.clientHeight });
      w.setState(stateRef.current);
      w.setRunning(!entityTargets(stateRef.current).frozen);
    });
    return () => { dead = true; world.current?.destroy(); world.current = null; };
  }, [client, paused]);

  useEffect(() => {
    stateRef.current = state;
    world.current?.setState(state);
    world.current?.setRunning(!entityTargets(state).frozen);
  }, [state]);

  return (
    <div aria-hidden data-state={paused ? "still" : state} className="absolute inset-0 overflow-hidden rounded-[20px]" style={{ background: CHAT_CONFIG.bgColor }}>
      {client && !paused && <canvas ref={ref} className="h-full w-full" />}
    </div>
  );
}
