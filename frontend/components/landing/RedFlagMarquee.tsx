"use client";

import { Pause, Play, ShieldCheck, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

const N = [0, 1, 2, 3, 4] as const;

function Row({ texts, truth }: { texts: string[]; truth?: boolean }) {
  const Icon = truth ? ShieldCheck : TriangleAlert;
  // Two identical halves; the track slides by half its width so the loop is seamless.
  const half = (copy: boolean) => (
    <ul className="flex shrink-0 gap-3 pe-3" data-copy={copy || undefined}>
      {texts.map((text, i) => (
        <li key={i} data-pair={i} className="flag-chip flex min-h-14 shrink-0 items-center gap-2.5 rounded-card border border-rule-strong bg-paper-raised px-4">
          <Icon aria-hidden size={18} className={truth ? "text-green" : "text-amber"} />
          <span className="whitespace-nowrap text-[17px] font-semibold text-ink">{text}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee-track flex w-max" data-dir={truth ? "rev" : undefined}>
      {half(false)}
      {half(true)}
    </div>
  );
}

/**
 * What scammers say, and the truth in the same position. CSS motion only under html.motion-ok; hover, focus
 * or the button pauses it. Screen readers get the pairs as a plain list instead of the moving rows.
 */
export function RedFlagMarquee() {
  const t = useTranslations("flags");
  const tc = useTranslations("common");
  const [paused, setPaused] = useState(false);
  const scams = N.map((i) => t(`s${i}`));
  const truths = N.map((i) => t(`t${i}`));
  return (
    <section aria-labelledby="flags-h" className="border-t border-rule py-[var(--section-y-tight)]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-4 px-5 sm:px-8">
        <h2 id="flags-h" className="font-display text-[clamp(28px,3.4vw,40px)] leading-tight">{t("title")}</h2>
        <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused}
          className="marquee-toggle min-h-11 cursor-pointer items-center gap-2 rounded-chip border border-rule-strong bg-paper-raised px-4 text-[15px] font-semibold">
          {paused ? <Play aria-hidden size={15} /> : <Pause aria-hidden size={15} />} {paused ? tc("motionPlay") : tc("motionPause")}
        </button>
      </div>
      <ul className="sr-only">
        {N.map((i) => <li key={i}>{t("pair", { scam: scams[i], truth: truths[i] })}</li>)}
      </ul>
      <div aria-hidden className="marquee mt-8 grid gap-3" data-paused={paused || undefined}>
        <Row texts={scams} />
        <Row texts={truths} truth />
      </div>
      <p className="mx-auto mt-6 flex max-w-[1200px] flex-wrap gap-x-4 gap-y-1 px-5 text-[15px] text-ink-faint sm:px-8">
        <a className="inline-flex min-h-11 items-center text-neel" href="https://www.uscis.gov/scams-fraud-and-misconduct/avoid-scams/common-scams" target="_blank" rel="noreferrer">{t("sourceUscis")}</a>
        <a className="inline-flex min-h-11 items-center text-neel" href="https://www.justice.gov/eoir/recognition-accreditation-roster-reports" target="_blank" rel="noreferrer">{t("sourceEoir")}</a>
      </p>
    </section>
  );
}
