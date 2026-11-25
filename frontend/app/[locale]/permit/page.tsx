"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AskRep, EmptyState, Loading, PageHeader, Pill, RuleSource } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api, type RuleRef } from "@/lib/api";
import { fmtDate } from "@/lib/format";

type Permit = { person_label: string; category: string | null; expires_on: string; file_by: string | null; days_left: number; state: "ok" | "file_now" | "expired" | "check_official"; rule: RuleRef };

export default function PermitPage() {
  const t = useTranslations("permit");
  const ts = useTranslations("scan");
  const locale = useLocale();
  const [rows, setRows] = useState<Permit[] | null>(null);
  const [share, setShare] = useState<boolean | null>(null);
  useEffect(() => { void api<Permit[]>("/permit-radar").then(setRows).catch(() => setRows([])); }, []);

  async function toggle(v: boolean) {
    const out = await api<{ permit_date_sharing: boolean }>("/consents", { method: "PUT", json: { permit_date_sharing: v } });
    setShare(out.permit_date_sharing);
  }

  const tone = { ok: "safe", file_now: "caution", expired: "danger", check_official: "caution" } as const;
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      {!rows ? <Loading /> : rows.length === 0 ? (
        <EmptyState text={t("none")} action={<Link className="btn btn-primary" href="/scan">{ts("title")}</Link>} />
      ) : (
        <ul className="grid gap-3">
          {rows.map((p, i) => (
            <li key={i} className={`panel grid gap-2 p-4 ${p.state === "file_now" ? "border-s-[6px] border-s-marigold-edge" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{p.person_label}{p.category ? ` · ${p.category}` : ""}</span>
                <Pill tone={tone[p.state]}>{t(`states.${p.state}`)}</Pill>
              </div>
              <p className="num text-lg">{t("expires", { date: fmtDate(locale, p.expires_on) })}</p>
              {p.file_by && <p className="num">{t("fileBy", { date: fmtDate(locale, p.file_by) })}</p>}
              <RuleSource rule={p.rule} />
            </li>
          ))}
        </ul>
      )}
      <div className="panel mt-6 grid gap-2 p-4">
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" checked={share ?? true} onChange={(e) => toggle(e.target.checked)} className="size-5" />
          {t("share")}
        </label>
        <p className="text-sm text-ink-soft">{t("shareNote")}</p>
      </div>
      <div className="mt-6"><AskRep /></div>
    </AppShell>
  );
}
