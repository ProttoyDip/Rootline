"use client";

import { m, useScroll, useTransform } from "motion/react";
import { useLocale } from "next-intl";
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { rtlLocales, type Locale } from "@/i18n/routing";
import { usePauseMotion } from "@/lib/motion-pref";

/**
 * The media card grows to the full frame as the reader scrolls, while the two halves of the title part.
 * It follows the page's own scrolling (no wheel or touch is ever blocked). Without JavaScript, with reduced
 * motion or Pause motion it is the finished state: a full-width frame under its title.
 */
export function ScrollExpand({ first, second, children }: { first: string; second: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { paused } = usePauseMotion();
  const client = useSyncExternalStore(() => () => {}, () => true, () => false);
  const live = client && !paused;
  const dir = rtlLocales.includes(useLocale() as Locale) ? -1 : 1;

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // phones start larger, or the card is a thumbnail; read inside the transform so resizing is honoured
  const scale = useTransform(scrollYProgress, (p) => {
    const start = typeof window !== "undefined" && window.innerWidth < 768 ? 0.62 : 0.36;
    return start + (1 - start) * Math.min(1, p / 0.75);
  });
  const left = useTransform(scrollYProgress, [0, 0.75], ["0vw", `${-55 * dir}vw`]);
  const right = useTransform(scrollYProgress, [0, 0.75], ["0vw", `${55 * dir}vw`]);
  // a function, not a range: Motion hands ranges to a native scroll timeline whose offsets differ from this one
  const fade = useTransform(scrollYProgress, (p) => Math.min(1, Math.max(0, (0.7 - p) / 0.35)));

  const title = "font-display text-[clamp(38px,6vw,88px)] leading-[1.05] text-center";

  return (
    // one element throughout: useScroll keeps watching the node it first saw
    <div ref={ref} className={`scroll-expand bg-dye-deep text-[#e1e0cc] ${live ? "h-[230vh]" : "py-[var(--section-y-tight)]"}`} data-live={live ? "" : undefined}>
      <div className={live ? "sticky top-0 grid h-[100dvh] place-items-center overflow-hidden pt-24" : "grid justify-items-center gap-8 px-5"}>
        {!live && <h2 className={title}>{first} {second}</h2>}
        <m.div data-testid="expand-media" style={live ? { scale } : { scale: 1 }}
          className={`relative aspect-video overflow-hidden rounded-[24px] bg-dye shadow-lift ${live ? "w-[min(1200px,94vw)] max-h-[calc(100dvh-8rem)] max-md:aspect-[4/5]" : "w-[min(1200px,100%)] max-md:aspect-[4/5]"}`}>
          {children}
        </m.div>
        {live && (
          <h2 className="pointer-events-none absolute inset-0 grid content-center gap-2 px-4 [text-shadow:0_2px_24px_rgb(0_0_0/0.75)]">
            <m.span className={title} style={{ x: left, opacity: fade }}>{first}</m.span>
            <m.span className={title} style={{ x: right, opacity: fade }}>{second}</m.span>
          </h2>
        )}
      </div>
    </div>
  );
}
