"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * The signature root line (DESIGN.md). One slightly hand-drawn 2px path down the inline-start edge.
 * Finished items sit on it; upcoming ones hang just off it. When `done` increases, the line grows by one
 * segment over 600ms. That is the only celebratory motion in the product. Off under reduced motion.
 */
export type RootItem = { key: string; done: boolean; content: ReactNode };

function seeded(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

export function RootLine({ items, label }: { items: RootItem[]; label: string }) {
  const ol = useRef<HTMLOListElement>(null);
  const grown = useRef<SVGPathElement>(null);
  const [geo, setGeo] = useState<{ d: string; h: number; ys: number[] } | null>(null);
  const doneCount = items.filter((i) => i.done).length;
  const prevDone = useRef(doneCount);

  useLayoutEffect(() => {
    const build = () => {
      const el = ol.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const ys = Array.from(el.querySelectorAll<HTMLElement>("[data-node]")).map((n) => {
        const r = n.getBoundingClientRect();
        return r.top - top + r.height / 2;
      });
      const h = el.clientHeight;
      const rand = seeded(7);
      const pts: [number, number][] = [[12, 2], ...ys.map((y) => [12 + (rand() - 0.5) * 2.4, y] as [number, number]), [12, h - 2]];
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        const my = (y0 + y1) / 2;
        const w = (rand() - 0.5) * 3;
        d += ` C ${(x0 + w).toFixed(1)} ${my.toFixed(1)}, ${(x1 - w).toFixed(1)} ${my.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      }
      setGeo({ d, h, ys });
    };
    build();
    const ro = new ResizeObserver(build);
    if (ol.current) ro.observe(ol.current);
    return () => ro.disconnect();
  }, [items.length]);

  useEffect(() => {
    const p = grown.current;
    if (!p || !geo) return;
    const L = p.getTotalLength();
    const lenAt = (y: number) => {
      let lo = 0;
      let hi = L;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        if (p.getPointAtLength(mid).y < y) lo = mid; else hi = mid;
      }
      return lo;
    };
    const target = doneCount === 0 ? 0 : lenAt(geo.ys[doneCount - 1] ?? 0);
    p.style.strokeDasharray = `${L} ${L}`;
    const animate = doneCount > prevDone.current;
    p.classList.toggle("animate", animate);
    if (animate) {
      const from = prevDone.current === 0 ? 0 : lenAt(geo.ys[prevDone.current - 1] ?? 0);
      p.style.strokeDashoffset = String(L - from);
      void p.getBoundingClientRect();
    }
    p.style.strokeDashoffset = String(L - target);
    prevDone.current = doneCount;
  }, [geo, doneCount]);

  return (
    <ol ref={ol} aria-label={label} className="relative m-0 grid list-none gap-4 p-0 ps-11">
      {geo && (
        <svg aria-hidden="true" className="absolute inset-y-0 start-0 h-full w-6 overflow-visible" viewBox={`0 0 24 ${geo.h}`} preserveAspectRatio="none">
          <path d={geo.d} className="rl-future" fill="none" strokeWidth={2} strokeLinecap="round" />
          <path ref={grown} d={geo.d} className="rl-grown" fill="none" strokeWidth={2} strokeLinecap="round" />
        </svg>
      )}
      {items.map((it) => (
        <li key={it.key} className="relative grid min-h-11 gap-0.5">
          {!it.done && <span aria-hidden="true" className="absolute -start-8 top-2.5 h-0.5 w-2 rounded bg-line-strong" />}
          <span
            data-node
            aria-hidden="true"
            className={`absolute top-1 size-3.5 rounded-full border-2 border-harbour ${it.done ? "-start-[38px] bg-harbour" : "-start-[26px] bg-surface"}`}
          />
          {it.content}
        </li>
      ))}
    </ol>
  );
}

/** The same line joining people on a case ("Who's with me"). */
export function WhoLine({ people }: { people: { initials: string; name: string; role: string }[] }) {
  return (
    <div className="relative flex items-start justify-between">
      <svg aria-hidden="true" className="absolute inset-x-[22px] top-[21px] h-1 w-[calc(100%-44px)] overflow-visible" viewBox="0 0 100 4" preserveAspectRatio="none">
        <path d="M0 2 C 18 0.8, 32 3.2, 50 2 S 82 0.9, 100 2" vectorEffect="non-scaling-stroke" fill="none" stroke="var(--harbour)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      {people.map((p) => (
        <div key={p.name} className="relative grid w-24 justify-items-center gap-1.5 text-center text-sm">
          <span className="grid size-11 place-items-center rounded-full border-2 border-harbour bg-harbour-tint font-bold text-harbour">{p.initials}</span>
          <b className="font-semibold">{p.name}</b>
          <span className="text-[13px] text-ink-soft">{p.role}</span>
        </div>
      ))}
    </div>
  );
}
