"use client";

/**
 * CrowdCanvas: a slow crowd of hand-drawn people walking along the bottom of a section.
 *
 * Adapted for Rootline from Skiper UI "Skiper 39 / Canvas_Landing_004" by @gurvinder-singh02
 * (https://skiper-ui.com). The free Skiper UI version requires attribution: keep this header, and
 * keep the credit in README and on /credits.
 * Skiper 39 is itself inspired by https://codepen.io/zadvorsky/pen/xxwbBQV.
 * Illustrations: Open Peeps by Pablo Stanley (https://www.openpeeps.com), CC0.
 *
 * Changes from the original:
 * - Stops drawing when off screen, when the tab is hidden, when paused, or under reduced motion.
 *   Under those it shows one still frame.
 * - Device pixel ratio capped at 2. Fewer people on narrow screens (`density`).
 * - People scale with the canvas height, so phones get a smaller crowd.
 * - Resizes with a ResizeObserver on the canvas, not the window.
 * - Typed without `any`. Cleans up the image load handler on unmount.
 * - Decorative: aria-hidden. Pair it with a visible pause control (WCAG 2.2.2).
 */

import { gsap } from "gsap";
import { useEffect, useRef } from "react";

export type CrowdCanvasProps = {
  /** Sprite sheet of people laid out in a grid (Open Peeps: 15 across, 7 down). */
  src: string;
  /** Number of people across the sheet. */
  rows?: number;
  /** Number of people down the sheet. */
  cols?: number;
  /** Share of the sheet on screen at once, 0–1. Narrow screens get half of this. */
  density?: number;
  /** Freeze on a still frame (wire this to the page's pause button and motion setting). */
  paused?: boolean;
  className?: string;
};

type Peep = {
  rect: [number, number, number, number];
  width: number;
  height: number;
  x: number;
  y: number;
  anchorY: number;
  scaleX: number;
  walk: gsap.core.Timeline | null;
};

export function CrowdCanvas({
  src,
  rows = 15,
  cols = 7,
  density = 1,
  paused = false,
  className = "block h-full w-full",
}: CrowdCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const syncRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const img = new Image();
    img.decoding = "async";

    const stage = { width: 0, height: 0, dpr: 1 };
    const all: Peep[] = [];
    let available: Peep[] = [];
    const crowd: Peep[] = [];
    let scale = 1;
    let onScreen = true;
    let ticking = false;
    let disposed = false;

    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    const takeRandom = <T,>(arr: T[]): T => arr.splice((Math.random() * arr.length) | 0, 1)[0];
    const shouldRun = () =>
      onScreen && !pausedRef.current && !reduce.matches && document.visibilityState !== "hidden";

    const render = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
      for (const p of crowd) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.scaleX, 1);
        ctx.drawImage(img, p.rect[0], p.rect[1], p.rect[2], p.rect[3], 0, 0, p.width, p.height);
        ctx.restore();
      }
    };

    const reset = (p: Peep) => {
      const direction = Math.random() > 0.5 ? 1 : -1;
      const offsetY = (100 - 250 * gsap.parseEase("power2.in")(Math.random())) * scale;
      const startY = stage.height - p.height + offsetY;
      let startX: number;
      let endX: number;
      if (direction === 1) {
        startX = -p.width;
        endX = stage.width;
        p.scaleX = 1;
      } else {
        startX = stage.width + p.width;
        endX = 0;
        p.scaleX = -1;
      }
      p.x = startX;
      p.y = startY;
      p.anchorY = startY;
      return { startY, endX };
    };

    const walk = (p: Peep, startY: number, endX: number) => {
      const xDuration = 10;
      const yDuration = 0.25;
      const tl = gsap.timeline({ paused: !shouldRun() });
      tl.timeScale(rand(0.5, 1.5));
      tl.to(p, { duration: xDuration, x: endX, ease: "none" }, 0);
      tl.to(p, { duration: yDuration, repeat: xDuration / yDuration, yoyo: true, y: startY - 10 * scale }, 0);
      return tl;
    };

    const remove = (p: Peep) => {
      const i = crowd.indexOf(p);
      if (i >= 0) crowd.splice(i, 1);
      p.walk?.kill();
      p.walk = null;
      available.push(p);
    };

    const add = (): Peep | undefined => {
      if (!available.length) return undefined;
      const p = takeRandom(available);
      const { startY, endX } = reset(p);
      p.walk = walk(p, startY, endX).eventCallback("onComplete", () => {
        remove(p);
        add();
      });
      crowd.push(p);
      crowd.sort((a, b) => a.anchorY - b.anchorY);
      return p;
    };

    const layout = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h || !img.naturalWidth || !all.length) return;
      stage.width = w;
      stage.height = h;
      stage.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * stage.dpr);
      canvas.height = Math.round(h * stage.dpr);

      const rw = img.naturalWidth / rows;
      const rh = img.naturalHeight / cols;
      scale = Math.max(0.5, Math.min(1, h / (rh * 2.4)));

      for (const p of crowd) p.walk?.kill();
      crowd.length = 0;
      const share = Math.max(0, Math.min(1, density)) * (w < 640 ? 0.5 : 1);
      const count = Math.max(1, Math.round(all.length * share));
      available = [...all].sort(() => Math.random() - 0.5).slice(0, count);
      for (const p of available) {
        p.width = rw * scale;
        p.height = rh * scale;
      }
      while (available.length) add()?.walk?.progress(Math.random());
      render();
    };

    const sync = () => {
      if (disposed) return;
      const run = shouldRun();
      for (const p of crowd) p.walk?.paused(!run);
      if (run && !ticking) {
        gsap.ticker.add(render);
        ticking = true;
      } else if (!run && ticking) {
        gsap.ticker.remove(render);
        ticking = false;
      }
      if (!run) render();
    };
    syncRef.current = sync;

    img.onload = () => {
      if (disposed) return;
      const rw = img.naturalWidth / rows;
      const rh = img.naturalHeight / cols;
      for (let i = 0; i < rows * cols; i++) {
        all.push({
          rect: [(i % rows) * rw, ((i / rows) | 0) * rh, rw, rh],
          width: rw,
          height: rh,
          x: 0,
          y: 0,
          anchorY: 0,
          scaleX: 1,
          walk: null,
        });
      }
      layout();
      sync();
    };
    img.src = src;

    const ro = new ResizeObserver(() => {
      layout();
      sync();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      sync();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);

    return () => {
      disposed = true;
      img.onload = null;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      gsap.ticker.remove(render);
      for (const p of crowd) p.walk?.kill();
    };
  }, [src, rows, cols, density]);

  useEffect(() => {
    pausedRef.current = paused;
    syncRef.current();
  }, [paused]);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
