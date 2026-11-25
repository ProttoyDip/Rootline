"use client";

import { Check, Clock, Phone, Shield, Siren, WifiOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { EmergencyButton } from "@/components/EmergencyButton";
import { Pill } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api";
import { fmtTime } from "@/lib/format";
import { flushAlerts, queuedAlerts } from "@/lib/offline";

type Delivery = { recipient: string; channel: string; status: string; at: string };
type Event = { id: string; client_id: string; created_at: string; status: string; deliveries: Delivery[] };

export default function EmergencyPage() {
  return (
    <AppShell publicPage>
      <Suspense>
        <Emergency />
      </Suspense>
    </AppShell>
  );
}

function Emergency() {
  const t = useTranslations("sos");
  const locale = useLocale();
  const clientId = useSearchParams().get("id");
  const [event, setEvent] = useState<Event | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [startedAt, setStartedAt] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    async function tick() {
      const sent = (await flushAlerts()) as Event[];
      const pending = await queuedAlerts();
      if (stop) return;
      setWaiting(pending.length);
      const key = `rootline-alert-${clientId}`;
      const mine = sent.find((e) => e.client_id === clientId);
      if (mine) {
        setEvent(mine);
        try { sessionStorage.setItem(key, JSON.stringify(mine)); } catch { /* storage blocked */ }
      } else if (!event) {
        // Never re-post from this page: a made-up id in the URL must not start a new alert.
        try {
          const saved = sessionStorage.getItem(key);
          if (saved) {
            const ev = JSON.parse(saved) as Event;
            const log = await api<Delivery[]>(`/emergency/${ev.id}/log`).catch(() => ev.deliveries);
            if (!stop) setEvent({ ...ev, deliveries: log });
          }
        } catch { /* storage blocked */ }
      }
      const p = pending.find((a) => a.client_id === clientId);
      if (p) setStartedAt(p.created_at);
    }
    void tick();
    const id = window.setInterval(tick, 5000);
    window.addEventListener("online", tick);
    return () => { stop = true; clearInterval(id); window.removeEventListener("online", tick); };
  }, [clientId, event]);

  if (!clientId) {
    return (
      <div className="grid justify-items-center gap-6 py-10">
        <EmergencyButton size={120} />
        <Link className="btn btn-quiet" href="/encounter"><Shield className="icon" aria-hidden="true" />{t("openRights")}</Link>
      </div>
    );
  }

  const created = event?.created_at ?? startedAt;
  return (
    <div className="grid gap-5">
      <section role="status" aria-live="assertive" className="grid gap-2 rounded-[16px] bg-danger-fill p-5 text-on-danger">
        <h1 className="flex items-center gap-2 text-[1.75rem] font-bold leading-tight"><Siren className="icon" aria-hidden="true" />{t("heading")}</h1>
        <p className="text-lg">{t("body")}</p>
      </section>
      {waiting > 0 && (
        <p className="flex items-start gap-3 rounded-[10px] border border-caution bg-caution-tint p-3">
          <WifiOff className="icon text-caution" aria-hidden="true" />{t("offlineQueued", { count: waiting })}
        </p>
      )}
      <section className="grid gap-3">
        <h2 className="text-lg font-bold">{t("whoTold")}</h2>
        <ul className="panel">
          {(event?.deliveries ?? []).map((d, i) => (
            <li key={i} className={`flex min-h-16 items-center gap-3 px-4 py-3 ${i ? "border-t border-line" : ""}`}>
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-semibold">{d.recipient}</span>
                <span className="num text-sm text-ink-soft">{d.channel.replace("_sim", " (simulated)")}, {fmtTime(locale, d.at)}</span>
              </span>
              {d.status === "sent" || d.status === "delivered"
                ? <Pill tone="safe" icon={Check}>{t("delivered")}</Pill>
                : <Pill tone="caution" icon={Clock}>{t("waiting")}</Pill>}
            </li>
          ))}
          {!event && <li className="flex min-h-16 items-center gap-3 px-4"><Pill tone="caution" icon={Clock}>{t("waiting")}</Pill></li>}
        </ul>
      </section>
      <Link className="btn btn-primary" href="/encounter"><Shield className="icon" aria-hidden="true" />{t("openRights")}</Link>
      <a className="btn btn-quiet" href="tel:+15550199"><Phone className="icon" aria-hidden="true" />Grace Okafor</a>
      {created && <p className="text-sm text-ink-soft">{t("started", { time: fmtTime(locale, created) })}</p>}
    </div>
  );
}
