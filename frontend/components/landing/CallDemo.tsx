"use client";

import { Check, Pause, PhoneCall, Play } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { usePauseMotion } from "@/lib/motion-pref";

const ANSWERS = [{ key: 1, text: "ride" }, { key: 2, text: "help" }, { key: 9, text: "emergency" }] as const;
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * A reminder call, played. PLANNED: Rootline does not place calls or read keypad replies yet, and the page says
 * so. It plays only on screen and can be paused; with motion off it shows every key with its meaning, still.
 */
export function CallDemo() {
  const t = useTranslations("call");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { paused: still } = usePauseMotion();
  const [i, setI] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const num = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : locale === "bn" ? "bn-BD" : locale);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (still || stopped || !seen) return;
    let next = 0;
    const press = window.setTimeout(() => {
      setPressed(true);
      next = window.setTimeout(() => { setPressed(false); setI((n) => (n + 1) % (ANSWERS.length + 1)); }, 450);
    }, i === ANSWERS.length ? 1800 : 2200);
    return () => { window.clearTimeout(press); window.clearTimeout(next); };
  }, [i, still, stopped, seen]);

  const done = still ? ANSWERS.length : i;
  const current = still ? null : ANSWERS[i] ?? null;

  return (
    <div ref={ref} className="rounded-[20px] bg-paper-raised p-5 text-ink">
      <p className="flex items-start gap-2">
        <PhoneCall aria-hidden size={18} className={`mt-1 shrink-0 text-neel ${current && !stopped ? "call-ring" : ""}`} />
        <span>{t("prompt")}</span>
      </p>
      <div aria-hidden className="mt-4 grid max-w-[220px] grid-cols-3 gap-2" dir="ltr">
        {KEYS.map((d) => {
          const lit = current?.key === d;
          const red = d === 9;
          return (
            <span key={d} className={`grid h-12 place-items-center rounded-full border text-[19px] font-semibold transition-[transform,background-color,color] duration-200 ${
              lit ? (red ? "border-red text-red" : "border-neel text-neel") : "border-rule-strong text-ink-faint"
            } ${lit && pressed ? `scale-90 ${red ? "bg-red-tint" : "bg-neel-tint"}` : ""} ${lit && !pressed && !stopped ? "key-glow" : ""}`}>
              {num.format(d)}
            </span>
          );
        })}
      </div>
      <ul className="mt-4 grid min-h-[6.5rem] content-start gap-1.5">
        <AnimatePresence initial={false}>
          {ANSWERS.slice(0, done).map((a) => (
            <m.li key={a.key} className="flex items-center gap-2 text-ink-soft" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
              <Check aria-hidden size={16} className={a.key === 9 ? "text-red" : "text-green"} />
              <span><b className="tabular">{num.format(a.key)}</b> · {t(a.text)}</span>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      {!still && (
        <button type="button" aria-pressed={stopped} onClick={() => setStopped((s) => !s)}
          className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-chip border border-rule-strong px-4 text-[15px] font-semibold">
          {stopped ? <Play aria-hidden size={15} /> : <Pause aria-hidden size={15} />} {stopped ? tc("motionPlay") : tc("motionPause")}
        </button>
      )}
    </div>
  );
}
