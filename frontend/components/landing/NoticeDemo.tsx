"use client";

import { Check, Eye, RotateCcw, ScanEye } from "lucide-react";
import { animate, m, useMotionTemplate, useMotionValue, useSpring, useTransform, type MotionStyle } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DemoTag } from "@/components/Chrome";
import { fmtDate } from "@/lib/format";
import { motionAllowed, usePauseMotion } from "@/lib/motion-pref";
import { usePointerDepth } from "@/lib/usePointerDepth";

/** Invented notice. Confidence values mirror READ: under 0.85 (CONFIDENCE_FLOOR) means "needs check". */
const HEARING = "2027-03-04T14:00:00Z";
const FLOOR = 0.85;
const FIELDS = [
  { key: "date", confidence: 0.95 },
  { key: "time", confidence: 0.5 },
  { key: "court", confidence: 0.92 },
  { key: "anumber", confidence: 0.95 },
] as const;
/** When frames 1-4 start (ms). Frame 4 is the finished state the server renders. */
const STEPS = [300, 900, 1500, 2100] as const;
const RADIUS = 110;
const SPOT = { stiffness: 380, damping: 36, mass: 0.6 };

/**
 * The hero moment: a hearing notice is laid down and settles, the fields light one by one, three reminders
 * drop onto the root line, then a representative confirms. Over the notice, a lens shows what Rootline reads,
 * line for line; the button shows the same view to touch, keyboard and magnifier users.
 */
export function NoticeDemo() {
  const t = useTranslations("hero");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { paused } = usePauseMotion();
  const [step, setStep] = useState(0);
  const [replay, setReplay] = useState(0);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (!motionAllowed() || (replay === 0 && html.classList.contains("hero-seen"))) return;
    const timers = STEPS.map((ms, i) => window.setTimeout(() => setStep(i + 1), ms));
    timers.push(window.setTimeout(() => {
      try { sessionStorage.setItem("heroSeen", "1"); } catch {}
      html.classList.add("hero-seen");
    }, STEPS[3] + 700));
    return () => timers.forEach(clearTimeout);
  }, [replay]);

  // lens position and radius
  const x = useMotionValue(0), y = useMotionValue(0), r = useMotionValue(0);
  const sx = useSpring(x, SPOT), sy = useSpring(y, SPOT);
  const open = useRef(false);
  const lensStyle = { "--lens-x": useMotionTemplate`${sx}px`, "--lens-y": useMotionTemplate`${sy}px`, "--lens-r": useMotionTemplate`${r}px` } as MotionStyle;
  const ringLeft = useTransform(() => sx.get() - r.get());
  const ringTop = useTransform(() => sy.get() - r.get());
  const ringSize = useTransform(r, (v) => v * 2);
  const close = () => {
    if (!open.current) return;
    open.current = false;
    animate(r, 0, { duration: 0.45 });
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (paused || all) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left, py = e.clientY - box.top;
    if (!open.current) {
      open.current = true;
      if (r.get() < 1) { x.jump(px); y.jump(py); sx.jump(px); sy.jump(py); }
      animate(r, RADIUS, { duration: 0.6 });
    }
    x.set(px);
    y.set(py);
  };

  const depth = usePointerDepth();
  const driftX = useTransform(depth.x, (v) => -v * 10);
  const rotateY = useTransform(depth.x, (v) => v * 4);
  const rotateX = useTransform(depth.y, (v) => -v * 2);

  const value = {
    date: fmtDate(locale, HEARING),
    time: t("timeValue"),
    court: t("courtValue"),
    anumber: "A000-111-223",
  };

  // The same rows twice, so the lens twin lines up to the pixel.
  const sheet = (read: boolean) => (
    <div className="doc-paper grid gap-3 p-4 text-ink sm:p-5">
      <p className="pe-6 text-[15px] font-semibold text-ink-soft">{t("noticeTitle")}</p>
      <dl className="grid gap-2">
        {FIELDS.map((f) => {
          const low = f.confidence < FLOOR;
          return (
            <div key={f.key} className="grid min-w-0 gap-0.5">
              <dt className="text-[13px] font-semibold text-ink-faint">{t(`fields.${f.key}`)}</dt>
              <dd className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
                <span className={`tabular min-w-0 px-1 font-semibold ${read ? "" : "nd-field"}`} dir="auto">{value[f.key]}</span>
                <span className={`inline-flex min-h-6 items-center gap-1 text-[13px] font-semibold ${read ? "" : "invisible"} ${low ? "text-amber" : "text-green"}`}>
                  {low ? <ScanEye aria-hidden size={14} /> : <Check aria-hidden size={14} />}
                  {low ? tc("needsCheck") : new Intl.NumberFormat(locale, { style: "percent" }).format(f.confidence)}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );

  return (
    <div className="notice-demo mx-auto w-full min-w-0 max-w-[440px]" data-step={step} data-replay={replay > 0 ? "" : undefined}>
      <m.div className="dyed-cloth p-6 shadow-lift" style={{ x: driftX, rotateX, rotateY, transformPerspective: 1200 }}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <DemoTag />
          <button type="button" onClick={() => { setStep(0); setReplay((n) => n + 1); }} aria-label={t("replay")} title={t("replay")}
            className="relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-dye-stitch">
            <RotateCcw aria-hidden size={17} />
          </button>
        </div>
        <div className="nd-sheet">
          <m.div className={`relative ${all ? "lens-all" : ""}`} style={lensStyle} onPointerMove={onMove} onPointerDown={onMove}
            onPointerUp={(e) => { if (e.pointerType !== "mouse") close(); }} onPointerLeave={close}>
            <div className="lens-base">{sheet(false)}</div>
            <div aria-hidden={!all} className="lens-twin pointer-events-none absolute inset-0">{sheet(true)}</div>
            {!all && <m.span aria-hidden className="lens-ring pointer-events-none absolute rounded-full" style={{ left: ringLeft, top: ringTop, width: ringSize, height: ringSize }} />}
          </m.div>
        </div>
        <button type="button" aria-pressed={all} onClick={() => { close(); setAll((a) => !a); }}
          className="relative mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-chip border border-dye-stitch px-4 text-[15px] font-semibold">
          <Eye aria-hidden size={17} /> {t("showRead")}
        </button>
        <ul className="relative mt-3 flex flex-wrap gap-2" aria-label={t("remindersLabel")}>
          {(["r7", "r2", "r0"] as const).map((k, i) => (
            <li key={k} className="nd-chip rounded-chip border border-dye-stitch px-3 py-1 text-[14px] font-semibold" style={{ transitionDelay: `${i * 120}ms` }}>{t(k)}</li>
          ))}
        </ul>
        <div aria-hidden className="stitch-x relative mt-1" />
        <p className="nd-done relative mt-3 flex items-center gap-2 text-[15px] font-semibold">
          <Check aria-hidden size={18} /> {t("reviewed")}
        </p>
      </m.div>
    </div>
  );
}
