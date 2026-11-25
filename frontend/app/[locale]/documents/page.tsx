"use client";

import { FileText, ScanLine } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { EmptyState, Loading, PageHeader, Pill } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api, type Doc } from "@/lib/api";
import { fmtDate } from "@/lib/format";

export default function DocumentsPage() {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const ts = useTranslations("scan");
  const locale = useLocale();
  const [docs, setDocs] = useState<Doc[] | null>(null);
  useEffect(() => { void api<Doc[]>("/documents").then(setDocs).catch(() => setDocs([])); }, []);

  return (
    <AppShell>
      <PageHeader title={t("myDocs")}>
        <Link href="/scan" className="btn btn-primary w-fit"><ScanLine className="icon" aria-hidden="true" />{ts("title")}</Link>
      </PageHeader>
      {!docs ? <Loading /> : docs.length === 0 ? <EmptyState text={t("noDocs")} /> : (
        <ul className="grid gap-2">
          {docs.map((d) => {
            const toCheck = d.fields.filter((f) => f.needs_check && f.value).length;
            return (
              <li key={d.id}>
                <Link href={`/documents/${d.id}`} className="panel flex min-h-16 items-center gap-3 rounded-[10px] p-3 text-ink no-underline">
                  <FileText className="icon text-ink-soft" aria-hidden="true" />
                  <span className="grid min-w-0 flex-1">
                    <span className="font-semibold">{ts(`kinds.${d.kind}` as never)}</span>
                    <span className="truncate text-sm text-ink-soft">{d.filename} · {fmtDate(locale, d.created_at)}</span>
                  </span>
                  {d.status === "failed" ? <Pill tone="caution">{tc("needsCheck")}</Pill>
                    : toCheck ? <Pill tone="caution">{t("fieldsToCheck", { count: toCheck })}</Pill>
                    : <Pill tone="safe">{tc("confirmed")}</Pill>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
