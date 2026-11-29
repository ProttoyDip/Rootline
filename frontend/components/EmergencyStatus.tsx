"use client";

import { Check, Clock, Phone, Shield, Siren, WifiOff, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Pill } from "@/components/ui";
import { fmtTime } from "@/lib/format";
import { flushAlerts, queuedAlerts, sentEvent } from "@/lib/offline";

type Delivery = { recipient: string; channel: string; status: string; at: string };
export type AlertEvent = { id: string; client_id: string; created_at: string; status: string; deliveries: Delivery[] };

/**
 * "Alert started" confirmation. Rendered in place (no navigation), so it works with no network:
 * the alert sits in the offline queue and this view keeps retrying until it is delivered.
 */
export function EmergencyStatus({ clientId, startedAt, onClose }: { clientId: string; startedAt: string; onClose?: () => void }) {
  const t = useTranslations("sos");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [event, setEvent] = useState<AlertEvent | null>(null);
  const [waiting, setWaiting] = useState(1);

  useEffect(() => {
    let stop = false;
    async function tick() {
      await flushAlerts();
      const pending = await queuedAlerts();
      if (stop) return;
      setWaiting(pending.length);
      const mine = sentEvent<AlertEvent>(clientId);
      if (mine) setEvent(mine);
    }
    void tick();
    const id = window.setInterval(tick, 4000);
    window.addEventListener("online", tick);
    return () => { stop = true; clearInterval(id); window.removeEventListener("online", tick); };
  }, [clientId]);

  return (
    <div className="grid gap-5">
      <section role="status" aria-live="assertive" className="grid gap-2 rounded-[16px] bg-red-fill p-5 text-on-red">
        <h1 className="flex items-center gap-2 text-[1.75rem] font-bold leading-tight"><Siren className="icon" aria-hidden="true" />{t("heading")}</h1>
        <p className="text-lg">{t("body")}</p>
      </section>
      {!event && waiting > 0 && (
        <p className="flex items-start gap-3 rounded-[10px] border border-amber bg-amber-tint p-3">
          <WifiOff className="icon text-amber" aria-hidden="true" />{t("offlineQueued", { count: waiting })}
        </p>
      )}
      <section className="grid gap-3">
        <h2 className="text-lg font-bold">{t("whoTold")}</h2>
        <ul className="panel">
          {event ? event.deliveries.map((d, i) => (
            <li key={i} className={`flex min-h-16 items-center gap-3 px-4 py-3 ${i ? "border-t border-rule" : ""}`}>
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-semibold">{d.recipient}</span>
                <span className="num text-sm text-ink-soft">{d.channel.replace("_sim", " (simulated)")}, {fmtTime(locale, d.at)}</span>
              </span>
              {d.status === "sent" || d.status === "delivered" ? <Pill tone="safe" icon={Check}>{t("delivered")}</Pill>
                : d.status === "failed" ? <Pill tone="danger" icon={X}>{t("notSent")}</Pill>
                : <Pill tone="caution" icon={Clock}>{t(d.status === "simulated" ? "simulated" : "waiting")}</Pill>}
            </li>
          )) : (
            <li className="flex min-h-16 items-center gap-3 px-4"><Pill tone="caution" icon={Clock}>{t("waiting")}</Pill></li>
          )}
        </ul>
      </section>
      <a className="btn btn-primary" href={`/${locale}/encounter`}><Shield className="icon" aria-hidden="true" />{t("openRights")}</a>
      <a className="btn btn-quiet" href="tel:+15550199"><Phone className="icon" aria-hidden="true" />Grace Okafor</a>
      <p className="text-sm text-ink-soft">{t("started", { time: fmtTime(locale, event?.created_at ?? startedAt) })}</p>
      {onClose && <button className="btn btn-quiet" onClick={onClose}><X className="icon" aria-hidden="true" />{tc("close")}</button>}
    </div>
  );
}
