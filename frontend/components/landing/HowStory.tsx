"use client";

import { ListChecks, Scale, ScanText, Users } from "lucide-react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

const STEPS = [
  { key: "scan", actor: "family" },
  { key: "read", actor: "ai" },
  { key: "rules", actor: "rules" },
  { key: "remind", actor: "rules" },
  { key: "approve", actor: "human" },
] as const;
const ICON = { family: Users, ai: ScanText, rules: ListChecks, human: Scale } as const;

/**
 * From photo to lawyer. Every step's text is always in the page. On a desktop with motion allowed the visuals
 * share one sticky stage that follows the step being read; everywhere else each step shows its own visual.
 */
export function HowStory({ locale }: { locale: string }) {
  const t = useTranslations("story");
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 55%", "end 55%"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setActive(Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length))));
  });
  const num = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : locale === "bn" ? "bn-BD" : locale);

  const visual = (i: number) => {
    const Icon = ICON[STEPS[i].actor];
    return (
      <div className="doc-paper grid h-full content-center gap-4 p-8 text-ink">
        <Icon aria-hidden size={40} className="text-neel" />
        <p className="font-display text-[26px] leading-snug">{t(`${STEPS[i].key}.show`)}</p>
        <div className="stitch-x w-24" />
      </div>
    );
  };

  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
      <div aria-hidden className="story-stage relative min-w-0 lg:sticky lg:top-28 lg:h-[380px] lg:self-start" data-active={active ?? undefined}>
        {STEPS.map((s, i) => (
          <div key={s.key} className="story-layer" data-i={i} data-on={active === i ? "" : undefined}>{visual(i)}</div>
        ))}
      </div>
      <ol ref={list} className="relative min-w-0">
        <span aria-hidden className="stitch-y absolute bottom-8 start-[19px] top-8" />
        {STEPS.map((s, i) => {
          const Icon = ICON[s.actor];
          const human = s.actor === "human";
          return (
            <li key={s.key} className="story-step relative grid grid-cols-[40px_minmax(0,1fr)] gap-x-5 py-6 lg:min-h-[34vh]" data-on={active === i ? "" : undefined}>
              <span aria-hidden className={`story-num tabular relative grid size-10 place-items-center rounded-full border-2 font-bold ${human ? "border-neel bg-neel text-on-neel" : "border-stitch bg-paper-raised text-ink"}`}>
                {num.format(i + 1)}
              </span>
              <div className="min-w-0 pt-1">
                <h3 className="text-[22px] font-semibold leading-snug">{t(`${s.key}.title`)}</h3>
                <p className="mt-1 max-w-[52ch] text-ink-soft">{t(`${s.key}.body`)}</p>
                <p className={`mt-2 inline-flex items-center gap-1.5 text-[15px] font-semibold ${human ? "text-neel" : "text-ink-faint"}`}>
                  <Icon aria-hidden size={15} /> {t(`actors.${s.actor}`)}
                </p>
                <div aria-hidden className="story-inline mt-5 max-w-[440px]">{visual(i)}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
