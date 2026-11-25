"use client";

import { Copy, ExternalLink, Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { Loading, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { api, type RuleRef } from "@/lib/api";
import { fmtDate, money } from "@/lib/format";

type Row = { id: string; week_of: string; hours: number; paid_usd: number; min_wage: number; shortfall_usd: number; rule: RuleRef };
type Pay = { entries: Row[]; total_shortfall_usd: number };
type Draft = { draft: string; send_yourself_at: string; note: string };
type Packet = { name: string; sections: { title: string; items: string[] }[]; note: string };

export default function PayPage() {
  const t = useTranslations("pay");
  const locale = useLocale();
  const [pay, setPay] = useState<Pay | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [packet, setPacket] = useState<Packet | null>(null);
  const [copied, setCopied] = useState(false);
  const load = useCallback(() => api<Pay>("/pay-entries").then(setPay), []);
  useEffect(() => { void load(); }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPay(await api<Pay>("/pay-entries", { method: "POST", json: { week_of: f.get("week"), hours: Number(f.get("hours")), paid_usd: Number(f.get("paid")) } }));
    e.currentTarget.reset();
  }

  if (!pay) return <AppShell><Loading /></AppShell>;
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="grid gap-8">
        <form onSubmit={add} className="panel no-print grid gap-3 p-4 sm:grid-cols-4 sm:items-end">
          <div><label htmlFor="week" className="field-label">{t("week")}</label><input id="week" name="week" type="date" required className="input" /></div>
          <div><label htmlFor="hours" className="field-label">{t("hours")}</label><input id="hours" name="hours" type="number" step="0.25" min={0} max={168} required className="input num" /></div>
          <div><label htmlFor="paid" className="field-label">{t("paid")}</label><input id="paid" name="paid" type="number" step="0.01" min={0} required className="input num" /></div>
          <button className="btn btn-primary">{t("add")}</button>
        </form>

        <section className="grid gap-2" aria-live="polite">
          <ul className="grid gap-2">
            {pay.entries.map((r) => (
              <li key={r.id} className="panel flex flex-wrap items-center justify-between gap-2 rounded-[10px] p-3">
                <span className="num">{fmtDate(locale, r.week_of)} · {r.hours} h · {money(locale, r.paid_usd)}</span>
                {r.shortfall_usd > 0 ? <Pill tone="caution">{t("short", { amount: money(locale, r.shortfall_usd) })}</Pill> : <Pill tone="safe">{t("ok")}</Pill>}
              </li>
            ))}
          </ul>
          {pay.total_shortfall_usd > 0 && <p className="text-[1.375rem] font-bold">{t("total", { amount: money(locale, pay.total_shortfall_usd) })}</p>}
          {pay.entries[0] && <RuleSource rule={pay.entries[0].rule} />}
        </section>

        <Section title={t("draft")} id="d-h">
          <p className="text-sm text-ink-soft">{t("draftNote")}</p>
          {!draft ? <button className="btn btn-quiet w-fit" onClick={async () => setDraft(await api<Draft>("/pay-entries/complaint-draft"))}>{t("draft")}</button> : (
            <div className="grid gap-3">
              <textarea className="input min-h-64 font-[inherit]" defaultValue={draft.draft} lang="en" aria-label={t("draft")} />
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" onClick={async () => { await navigator.clipboard.writeText(draft.draft); setCopied(true); }}><Copy className="icon" aria-hidden="true" />{copied ? t("copied") : t("copy")}</button>
                <a className="btn btn-quiet" href={draft.send_yourself_at} target="_blank" rel="noreferrer"><ExternalLink className="icon" aria-hidden="true" />{t("sendAt")}</a>
              </div>
            </div>
          )}
        </Section>

        <Section title={t("renter")} id="r-h">
          <p className="text-sm text-ink-soft">{t("renterIntro")}</p>
          {!packet ? <button className="btn btn-quiet w-fit" onClick={async () => setPacket(await api<Packet>("/renter-packet"))}>{t("renter")}</button> : (
            <div className="panel grid gap-3 p-4" lang="en">
              <p className="text-lg font-bold">{packet.name}</p>
              {packet.sections.map((s) => <div key={s.title}><p className="font-semibold">{s.title}</p><ul className="list-disc ps-5">{s.items.map((i) => <li key={i}>{i}</li>)}</ul></div>)}
              <button className="btn btn-quiet no-print w-fit" onClick={() => window.print()}><Printer className="icon" aria-hidden="true" />Print</button>
            </div>
          )}
        </Section>
      </div>
    </AppShell>
  );
}
