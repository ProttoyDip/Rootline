"use client";

import { ChevronLeft, ChevronRight, Circle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/ui";
import { cachedRights, cacheRights, flushAlerts, newAlert, queueAlert, currentPosition } from "@/lib/offline";
import { fmtTime } from "@/lib/format";

type Card = { locale: string; version: string; source_url: string; review_status: string; title: string; points: string[]; footer: string };

/** Fixed, versioned content from the vetted file. No AI text on this screen (C1.3). Works offline. */
export default function EncounterPage() {
  const t = useTranslations("encounter");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [card, setCard] = useState<Card | null>(null);
  const [i, setI] = useState(0);
  const [recordedAt, setRecordedAt] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve(cachedRights<Card>(locale)).then((c) => { if (c) setCard(c); });
    fetch(`/api/rights-card?locale=${locale}`, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((c: Card | null) => { if (c) { setCard(c); cacheRights(locale, c); } })
      .catch(() => undefined);
  }, [locale]);

  async function record() {
    const a = newAlert("encounter");
    a.location = await currentPosition();
    await queueAlert(a);
    setRecordedAt(a.created_at);
    void flushAlerts();
  }

  if (!card) return <AppShell publicPage><Loading /></AppShell>;
  const n = card.points.length;

  return (
    <AppShell publicPage>
      <section aria-labelledby="rights-title" className="grid gap-5 rounded-[16px] bg-ink p-5 text-paper" style={{ minHeight: "60vh" }}>
        <h1 id="rights-title" className="text-[2.25rem] font-bold leading-tight">{card.title}</h1>
        <p className="text-sm opacity-80" aria-live="polite">{i + 1} / {n}</p>
        <p className="text-[1.75rem] font-semibold leading-snug">{card.points[i]}</p>
        <div className="mt-auto flex gap-3">
          <button className="btn min-h-14 flex-1 border-paper text-paper" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>
            <ChevronLeft className="icon mirror" aria-hidden="true" />{t("prev")}
          </button>
          <button className="btn min-h-14 flex-1 bg-paper text-ink" onClick={() => setI((x) => Math.min(n - 1, x + 1))} disabled={i === n - 1}>
            {t("next")}<ChevronRight className="icon mirror" aria-hidden="true" />
          </button>
        </div>
      </section>

      <div className="mt-5 grid gap-3">
        <button className="btn btn-danger min-h-14" onClick={record} disabled={!!recordedAt}>
          <Circle className="icon" aria-hidden="true" />{t("record")}
        </button>
        {recordedAt && <p role="status" className="rounded-[10px] border border-rule bg-paper-raised p-3">{t("recording", { time: fmtTime(locale, recordedAt) })}</p>}
        <details className="text-sm text-ink-soft">
          <summary className="min-h-11 cursor-pointer py-2">{tc("source")}</summary>
          <p>{card.footer}</p>
          <p>{t("version", { version: card.version })} · <a className="text-neel" href={card.source_url} target="_blank" rel="noreferrer">{card.source_url}</a></p>
          <p>{tc("reviewPending")}</p>
        </details>
      </div>
    </AppShell>
  );
}
