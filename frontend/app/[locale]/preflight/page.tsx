"use client";

import { AlertTriangle, ArrowLeftRight, Check, Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AppShell, useMe } from "@/components/AppShell";
import { AskRep, ErrorNote, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { api, ApiError, type Citation, type RuleRef } from "@/lib/api";

type Check = { kind: string; key?: string; status: "pass" | "fix" | "check" | "check_official"; message: string; rule: RuleRef };
type Mismatch = { field: string; left: Citation; left_value: string; right: Citation; right_value: string; tokens_changed: string[] };
type Report = { form: string; checks: Check[]; mismatches: Mismatch[]; rejection_risks: number };

export default function PreflightPage() {
  return <AppShell><Suspense><Preflight /></Suspense></AppShell>;
}

function Diff({ value, other }: { value: string; other: string }) {
  const mine = value.split(/s+/);
  const theirs = other.split(/s+/);
  return (
    <span className="num text-lg font-semibold">
      {mine.map((tok, i) => (
        <span key={i}>
          {i > 0 && " "}
          {tok !== theirs[i] ? <span className="underline decoration-caution decoration-[3px] underline-offset-4">{tok}</span> : tok}
        </span>
      ))}
    </span>
  );
}

function Preflight() {
  const t = useTranslations("preflight");
  const tf = useTranslations("field");
  const tc = useTranslations("common");
  const { me } = useMe();
  const caseParam = useSearchParams().get("case");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const caseId = caseParam ?? me?.case_id;
    if (!caseId) return setError(tc("error"));
    try {
      setReport(await api<Report>(`/preflight/${caseId}`, { method: "POST", json: { form: f.get("form"), signed: f.get("signed") === "on" } }));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tc("error"));
    }
  }

  const tone = { pass: "safe", fix: "danger", check: "caution", check_official: "caution" } as const;
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <form onSubmit={run} className="panel grid gap-4 p-4">
        <div>
          <label htmlFor="form" className="field-label">{t("form")}</label>
          <select id="form" name="form" className="input" defaultValue="I-765"><option value="I-765">I-765</option></select>
        </div>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="signed" />{t("signed")}</label>
        <ErrorNote error={error} />
        <button className="btn btn-primary w-fit">{t("submit")}</button>
      </form>

      {report && (
        <div className="mt-6 grid gap-6" aria-live="polite">
          <p className={`flex items-center gap-2 text-[1.375rem] font-bold ${report.rejection_risks ? "text-danger" : "text-safe"}`}>
            {report.rejection_risks ? <AlertTriangle className="icon" aria-hidden="true" /> : <Check className="icon" aria-hidden="true" />}
            {t("risks", { count: report.rejection_risks })}
          </p>

          <Section title={t("mismatches")} id="mm-h">
            {report.mismatches.length === 0 ? <p>{t("noMismatch")}</p> : (
              <ul className="grid gap-3">
                {report.mismatches.map((m, i) => (
                  <li key={i} className="panel grid gap-3 p-4">
                    <p className="font-semibold">{tf(m.field as never)}</p>
                    <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                      <div className="grid gap-1 rounded-[10px] border border-line p-3"><span className="text-sm text-ink-soft">{m.left.label}</span><Diff value={m.left_value} other={m.right_value} /></div>
                      <ArrowLeftRight className="icon justify-self-center text-caution" aria-hidden="true" />
                      <div className="grid gap-1 rounded-[10px] border border-line p-3"><span className="text-sm text-ink-soft">{m.right.label}</span><Diff value={m.right_value} other={m.left_value} /></div>
                    </div>
                    <p className="text-sm text-ink-soft">{t("fix")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={t("checks")} id="checks-h">
            <ul className="grid gap-2">
              {report.checks.map((c, i) => (
                <li key={i} className="panel grid gap-1 rounded-[10px] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{t(`kinds.${c.kind}` as never)}</span>
                    <Pill tone={tone[c.status]} icon={c.status === "pass" ? Check : c.status === "fix" ? AlertTriangle : Eye}>{t(`status.${c.status}`)}</Pill>
                  </div>
                  <span>{c.message}</span>
                  <RuleSource rule={c.rule} />
                </li>
              ))}
            </ul>
          </Section>
          <AskRep />
        </div>
      )}
    </>
  );
}
