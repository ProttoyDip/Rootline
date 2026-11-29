"use client";

import { animate } from "motion/react";
import { useEffect, useRef } from "react";
import { motionAllowed } from "@/lib/motion-pref";

/** A short beat, so the sentence is arriving as its figure starts to count. */
const AFTER_REVEAL = 0.15;

/**
 * A figure that counts up once. The server renders the true value. The final text, invisible, holds the width,
 * so the words around it never move. Takes the number, not a string: "50.000" in Spanish can't be read as 50.
 */
export function CountUp({ value, locale, percent = false }: { value: number; locale: string; percent?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const tag = locale === "ar" ? "ar-EG" : locale === "bn" ? "bn-BD" : locale;
  const final = new Intl.NumberFormat(tag, percent ? { style: "percent" } : {}).format(percent ? value / 100 : value);

  useEffect(() => {
    const el = ref.current;
    if (!el || !motionAllowed()) return;
    // already on screen when the page loads: leave the true figure alone
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    const nf = new Intl.NumberFormat(tag, percent ? { style: "percent" } : {});
    const show = (n: number) => { el.textContent = nf.format(percent ? n / 100 : n); };
    show(0); // set while still out of sight, so the true value never flashes and then restarts
    let run: ReturnType<typeof animate> | null = null;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      run = animate(0, value, { delay: AFTER_REVEAL, duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: (n) => show(Math.round(n)) });
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); run?.stop(); el.textContent = final; };
  }, [value, tag, percent, final]);

  return (
    <span className="inline-grid tabular-nums">
      <span className="col-start-1 row-start-1 opacity-0">{final}</span>
      <span ref={ref} aria-hidden className="col-start-1 row-start-1 text-end">{final}</span>
    </span>
  );
}
