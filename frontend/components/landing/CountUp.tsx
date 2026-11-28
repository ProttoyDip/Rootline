"use client";

import { animate } from "motion/react";
import { useEffect, useRef } from "react";
import { motionAllowed } from "@/lib/motion-pref";

/**
 * A number that counts up when it scrolls into view. The server renders the final figure formatted for the
 * locale; with reduced motion or Pause motion it stays put. Takes the value, not a string, so "50.000" in
 * Spanish can never be read back as 50.
 */
export function CountUp({ value, locale, percent = false, ms = 1100 }: { value: number; locale: string; percent?: boolean; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const fmt = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : locale === "bn" ? "bn-BD" : locale, percent ? { style: "percent" } : {});
  const final = fmt.format(percent ? value / 100 : value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : locale === "bn" ? "bn-BD" : locale, percent ? { style: "percent" } : {});
    let run: ReturnType<typeof animate> | null = null;
    const io = new IntersectionObserver(([e]) => {
      run?.stop();
      el.textContent = final;
      if (e?.isIntersecting && motionAllowed()) {
        run = animate(0, 1, {
          duration: ms / 1000, ease: [0.16, 1, 0.3, 1],
          onUpdate: (t) => { const n = Math.round(value * t); el.textContent = nf.format(percent ? n / 100 : n); },
        });
      }
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); run?.stop(); el.textContent = final; };
  }, [value, locale, percent, ms, final]);

  return <span ref={ref}>{final}</span>;
}
