"use client";

import { Check, Radar } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { AppShell, useMe } from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, PageHeader, Pill } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";

type Change = { id: string; rule_file: string; rule_key: string; proposed_row: { value: Record<string, unknown> }; summary: string; summary_mode: string; source_url: string; affected_case_ids: string[]; status: string; proposed_at: string };

export default function PolicyPage() {
  const t = useTranslations("pro");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { me } = useMe();
  const [rows, setRows] = useState<Change[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAttorney = me?.role === "attorney";

  const load = useCallback(() => api<Change[]>("/policy-radar").then(setRows), []);
  useEffect(() => { void load(); }, [load]);

  async function scan() {
    setBusy(true);
    try { await api("/policy-radar/scan", { method: "POST" }); await load(); setError(null); }
    catch (e) { setError(e instanceof ApiError && e.status === 503 ? tc("unavailable") : tc("error")); }
    finally { setBusy(false); }
  }

  return (
    <AppShell>
      <PageHeader title={t("policy")} intro={t("policyIntro")}>
        {isAttorney && <button className="btn btn-primary w-fit" disabled={busy} onClick={scan}><Radar className="icon" aria-hidden="true" />{t("scan")}</button>}
      </PageHeader>
      <ErrorNote error={error} />
      {!rows ? <Loading /> : rows.length === 0 ? <EmptyState text={t("noChanges")} /> : (
        <ul className="grid gap-3">
          {rows.map((c) => (
            <li key={c.id} className="panel grid gap-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{c.rule_file}: {c.rule_key}</span>
                {c.status === "pending" ? <Pill tone="caution">{t("pending")}</Pill> : <Pill tone="safe">{t("approved")}</Pill>}
              </div>
              <p lang="en">{c.summary}</p>
              <p className="num text-sm">{JSON.stringify(c.proposed_row.value)} · {t("affects", { count: c.affected_case_ids.length })} · {fmtDate(locale, c.proposed_at)}</p>
              <a className="break-all text-sm font-semibold text-harbour" href={c.source_url} target="_blank" rel="noreferrer">{c.source_url}</a>
              {isAttorney && c.status === "pending" && (
                <button className="btn btn-primary w-fit" onClick={async () => { await api(`/policy-radar/${c.id}/approve`, { method: "POST" }); await load(); }}>
                  <Check className="icon" aria-hidden="true" />{t("approveChange")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
