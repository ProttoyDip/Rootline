"use client";

import { Siren } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { EmergencyStatus } from "@/components/EmergencyStatus";
import { HelperMark } from "@/components/HelperMark";
import { currentPosition, flushAlerts, newAlert, queueAlert } from "@/lib/offline";

const RING = 276.5;
const TAP_MS = 400; // released sooner than this is a tap; held longer starts turning red

/**
 * Press and hold for 1 second (DESIGN.md) to avoid accidental taps, with a visible progress ring.
 * Space/Enter held works the same way. The alert is queued on the phone first, then sent, and the
 * confirmation opens in place (no page load), so the whole flow works with no network.
 */
export function EmergencyButton({ size = 76, onTap, label }: { size?: number; onTap?: () => void; label?: string }) {
  const t = useTranslations("sos");
  const ring = useRef<SVGCircleElement>(null);
  const timer = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const [fired, setFired] = useState<{ id: string; at: string } | null>(null);
  // with onTap the button is the helper face: a tap opens the chat, a hold is still the alert
  const [holding, setHolding] = useState(false);
  const redden = useRef<number | null>(null);
  const startedAt = useRef(0);

  const setRing = (p: number) => {
    if (ring.current) ring.current.style.strokeDashoffset = String(RING * (1 - p));
  };

  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!fired) return;
    const back = opener.current;
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFired(null); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); back?.focus(); };
  }, [fired]);

  async function fire() {
    setHolding(false);
    const alert = newAlert("emergency");
    setFired({ id: alert.client_id, at: alert.created_at });
    alert.location = await currentPosition();
    await queueAlert(alert);
    void flushAlerts();
    setRing(0);
  }

  function begin() {
    if (timer.current) return;
    const start = performance.now();
    startedAt.current = start;
    if (onTap) redden.current = window.setTimeout(() => setHolding(true), TAP_MS);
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

  function release() {
    const tapped = timer.current !== null && performance.now() - startedAt.current < TAP_MS;
    cancel();
    if (tapped) onTap?.();
  }

  function cancel() {
    if (redden.current) clearTimeout(redden.current);
    setHolding(false);
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    if (raf.current) cancelAnimationFrame(raf.current);
    setRing(0);
  }

  return (
    <>
      <div className="grid justify-items-center gap-1">
        <button
          ref={opener}
          type="button"
          aria-describedby="sos-hint"
          onPointerDown={(e) => { e.preventDefault(); begin(); }}
          onPointerUp={release}
          onPointerLeave={cancel}
          onPointerCancel={cancel}
          onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); begin(); } }}
          onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); release(); } }}
          // a screen reader "click" has no press and release: it opens the chat, which links to Emergency
          onClick={(e) => { if (e.detail === 0) onTap?.(); }}
          aria-label={onTap ? label : undefined}
          data-holding={holding ? "" : undefined}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative grid cursor-pointer place-items-center rounded-full p-0 text-[13px] font-bold leading-tight text-on-red select-none touch-none ${onTap ? "face-sos" : "bg-red-fill"}`}
          style={{ width: size, height: size }}
        >
          <svg aria-hidden="true" className="pointer-events-none absolute -inset-1.5 -rotate-90" style={{ width: size + 12, height: size + 12 }} viewBox="0 0 100 100">
            <circle ref={ring} cx="50" cy="50" r="44" fill="none" stroke="var(--red)" strokeWidth={4} strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING} />
          </svg>
          {onTap ? <HelperMark state="idle" size={size} /> : (
            <span className="grid justify-items-center gap-0.5">
              <Siren className="icon" aria-hidden="true" />
              {t("button")}
            </span>
          )}
        </button>
        <span id="sos-hint" className={`max-w-[84px] text-center text-xs leading-tight text-ink-soft ${onTap ? "rounded-full bg-paper-raised px-2 shadow-soft" : ""}`}>{t("hold")}</span>
      </div>
      {fired && (
        <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("heading")} className="still fixed inset-0 z-50 overflow-y-auto bg-paper px-4 py-6">
          <div className="mx-auto max-w-3xl">
            <EmergencyStatus clientId={fired.id} startedAt={fired.at} onClose={() => setFired(null)} />
          </div>
        </div>
      )}
    </>
  );
}
