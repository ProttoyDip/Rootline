"use client";

import { LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, Pill, Section } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { clearAlerts } from "@/lib/offline";

type Entry = { id: string; occurred_on: string; note: string };

/** Leave fast: replaces history (Back can't return), clears this page's data, lands on a neutral site. */
function quickExit() {
  try { sessionStorage.clear(); } catch { /* blocked */ }
  void clearAlerts().catch(() => undefined);
  window.location.replace("https://weather.com/");
}

export default function SafePage() {
  const t = useTranslations("safe");
  const locale = useLocale();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [sent, setSent] = useState(false);

  const load = useCallback(() => api<Entry[]>("/survivor/evidence").then(setEntries).catch(() => undefined), []);
  useEffect(() => {
    void load();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") quickExit(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await api("/survivor/evidence", { method: "POST", json: { occurred_on: f.get("date"), note: f.get("note") } });
    e.currentTarget.reset();
    await load();
  }

  async function screener(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await api("/survivor/screener", { method: "POST", json: { q1: f.get("q1"), q2: f.get("q2"), q3: f.get("q3") } });
    setSent(true);
  }

  return (
    <AppShell>
      <div className="sticky top-0 z-40 -mx-4 mb-4 flex justify-end bg-paper/95 px-4 py-2">
        <button className="btn btn-quiet min-h-11" onClick={quickExit}><LogOut className="icon-sm mirror" aria-hidden="true" />{t("exit")} (Esc)</button>
      </div>
      <PageHeader title={t("title")} intro={t("intro")} />
      <p className="mb-6 text-sm text-ink-soft">{t("discreet")}</p>

      <div className="grid gap-8">
        <Section title={t("log")} id="log-h">
          <form onSubmit={add} className="panel grid gap-3 p-4">
            <div><label htmlFor="date" className="field-label">{t("date")}</label><input id="date" name="date" type="date" required className="input" /></div>
            <div><label htmlFor="note" className="field-label">{t("note")}</label><textarea id="note" name="note" required className="input min-h-24" /></div>
            <button className="btn btn-primary w-fit">{t("add")}</button>
          </form>
          <ul className="grid gap-2">
            {entries.map((e) => (
              <li key={e.id} className="panel grid gap-1 rounded-[10px] p-3"><span className="num text-sm text-ink-soft">{fmtDate(locale, e.occurred_on)}</span><span className="whitespace-pre-wrap">{e.note}</span></li>
            ))}
          </ul>
        </Section>

        <Section title={t("screener")} id="scr-h">
          <p className="text-sm text-ink-soft">{t("screenerIntro")}</p>
          {sent ? <p role="status"><Pill tone="safe">{t("sentToAttorney")}</Pill></p> : (
            <form onSubmit={screener} className="panel grid gap-4 p-4">
              {(["q1", "q2", "q3"] as const).map((q) => (
                <fieldset key={q} className="grid gap-1">
                  <legend className="field-label">{t(q)}</legend>
                  <div className="flex flex-wrap gap-4">
                    {(["yes", "no", "notSure"] as const).map((a) => (
                      <label key={a} className="flex min-h-11 items-center gap-2"><input type="radio" name={q} value={a} required />{t(a)}</label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <button className="btn btn-primary w-fit">{t("send")}</button>
            </form>
          )}
        </Section>
      </div>
    </AppShell>
  );
}
