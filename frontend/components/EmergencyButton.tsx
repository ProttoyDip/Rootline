"use client";

import { Siren } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { currentPosition, flushAlerts, newAlert, queueAlert } from "@/lib/offline";

const RING = 276.5;

/**
 * Press and hold for 1 second (DESIGN.md) to avoid accidental taps, with a visible progress ring.
 * Space/Enter held works the same way. The alert is queued on the phone first, then sent, so it
 * survives a lost connection.
 */
export function EmergencyButton({ size = 76 }: { size?: number }) {
  const t = useTranslations("sos");
  const router = useRouter();
  const ring = useRef<SVGCircleElement>(null);
  const timer = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const setRing = (p: number) => {
    if (ring.current) ring.current.style.strokeDashoffset = String(RING * (1 - p));
  };

  async function fire() {
    setHint(t("sent"));
    const alert = newAlert("emergency");
    alert.location = await currentPosition();
    await queueAlert(alert);
    await flushAlerts();
    router.push(`/emergency?id=${alert.client_id}`);
  }

  function begin() {
    if (timer.current) return;
    const start = performance.now();
    const frame = (now: number) => {
      const p = Math.min(1, (now - start) / 1000);
      setRing(p);
      if (p < 1) raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void fire();
    }, 1000);
  }

  function cancel() {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    if (raf.current) cancelAnimationFrame(raf.current);
    setRing(0);
  }

  return (
    <div className="grid justify-items-center gap-1">
      <button
        type="button"
        aria-describedby="sos-hint"
        onPointerDown={(e) => { e.preventDefault(); begin(); }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); begin(); } }}
        onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") cancel(); }}
        onContextMenu={(e) => e.preventDefault()}
        className="relative grid cursor-pointer place-items-center rounded-full bg-danger-fill p-0 text-[13px] font-bold leading-tight text-on-danger select-none touch-none"
        style={{ width: size, height: size }}
      >
        <svg aria-hidden="true" className="pointer-events-none absolute -inset-1.5 -rotate-90" style={{ width: size + 12, height: size + 12 }} viewBox="0 0 100 100">
          <circle ref={ring} cx="50" cy="50" r="44" fill="none" stroke="var(--danger)" strokeWidth={4} strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING} />
        </svg>
        <span className="grid justify-items-center gap-0.5">
          <Siren className="icon" aria-hidden="true" />
          {t("button")}
        </span>
      </button>
      <span id="sos-hint" className="max-w-[84px] text-center text-xs leading-tight text-ink-soft" aria-live="polite">
        {hint ?? t("hold")}
      </span>
    </div>
  );
}
