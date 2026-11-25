"use client";

import { AlertTriangle, BookOpen, HelpCircle, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { AskRep, ErrorNote, PageHeader } from "@/components/ui";
import { api, ApiError, type Citation } from "@/lib/api";

type Verdict = {
  verdict: "likely_scam" | "couldnt_verify" | "matches_official_listing";
  reasons: { text: string; key: string; source: Citation }[];
  search_available: boolean;
  official_listings: { name: string; url: string }[];
};

const STYLE = {
  likely_scam: { icon: AlertTriangle, box: "border-danger bg-danger-tint", text: "text-danger" },
  couldnt_verify: { icon: HelpCircle, box: "border-caution bg-caution-tint", text: "text-caution" },
  matches_official_listing: { icon: ShieldCheck, box: "border-safe bg-safe-tint", text: "text-safe" },
};

export default function ScamPage() {
  const t = useTranslations("scam");
  const tc = useTranslations("common");
  const [out, setOut] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      setOut(await api<Verdict>("/scam-check", { method: "POST", json: { text: f.get("text") || null, name: f.get("name") || null, phone: f.get("phone") || null } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tc("error"));
    } finally {
      setBusy(false);
    }
  }

  const s = out ? STYLE[out.verdict] : null;
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <form onSubmit={submit} className="panel grid gap-4 p-4">
        <div><label htmlFor="text" className="field-label">{t("text")}</label><textarea id="text" name="text" className="input min-h-28" maxLength={5000} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="name" className="field-label">{t("name")}</label><input id="name" name="name" className="input" /></div>
          <div><label htmlFor="phone" className="field-label">{t("phone")}</label><input id="phone" name="phone" className="input" inputMode="tel" /></div>
        </div>
        <ErrorNote error={error} />
        <button className="btn btn-primary w-fit" disabled={busy}>{t("submit")}</button>
      </form>

      {out && s && (
        <section aria-live="polite" className="mt-6 grid gap-4">
          <div className={`grid gap-2 rounded-[16px] border-2 p-4 ${s.box}`}>
            <h2 className={`flex items-center gap-2 text-[1.75rem] font-bold leading-tight ${s.text}`}>
              <s.icon className="icon" aria-hidden="true" />{t(`verdicts.${out.verdict}`)}
            </h2>
            <p className="text-ink">{t(`verdictNotes.${out.verdict}`)}</p>
          </div>
          {!out.search_available && <p className="text-sm text-ink-soft">{t("searchDown")}</p>}
          <h3 className="text-lg font-bold">{t("reasons")}</h3>
          <ul className="grid gap-2">
            {out.reasons.map((r, i) => (
              <li key={i} className="panel grid gap-1 rounded-[10px] p-3">
                <span>{r.text}</span>
                <a className="flex min-h-11 items-center gap-1.5 break-all text-sm font-semibold text-harbour" href={r.source.ref} target="_blank" rel="noreferrer">
                  <BookOpen className="icon-sm flex-none" aria-hidden="true" />{r.source.label}
                </a>
              </li>
            ))}
          </ul>
          <h3 className="text-lg font-bold">{t("lists")}</h3>
          <ul className="grid gap-1">
            {out.official_listings.map((l) => <li key={l.url}><a className="text-harbour" href={l.url} target="_blank" rel="noreferrer">{l.name}</a></li>)}
          </ul>
          <AskRep />
        </section>
      )}
    </AppShell>
  );
}
