"use client";

import { BriefcaseBusiness, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { EmptyState, PageHeader, RuleSource, Section } from "@/components/ui";
import { api, type Doc, type RuleRef } from "@/lib/api";

type Result = { evaluation: "course_by_course" | "document_by_document"; why: string; licence_steps: string[]; licence_url: string | null; field: string | null; degree: string | null; country: string | null; rule: RuleRef };
type Match = { id: string; title: string; field: string; visible_to_recruiter: boolean };

export default function CareerPage() {
  const t = useTranslations("career");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [consent, setConsent] = useState(true);

  useEffect(() => {
    void api<Doc[]>("/documents").then((d) => setDocs(d.filter((x) => ["diploma", "transcript"].includes(x.kind))));
    void api<Match[]>("/matches").then((m) => { setMatches(m); if (m[0]) setConsent(m[0].visible_to_recruiter); });
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setResult(await api<Result>("/credentials", { method: "POST", json: { goal: f.get("goal"), document_id: f.get("doc") || null } }));
    setMatches(await api<Match[]>("/matches"));
  }

  async function toggle(v: boolean) {
    const out = await api<{ recruiter_matching: boolean }>("/consents", { method: "PUT", json: { recruiter_matching: v } });
    setConsent(out.recruiter_matching);
  }

  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <form onSubmit={submit} className="panel grid gap-4 p-4">
        <div><label htmlFor="goal" className="field-label">{t("goal")}</label>
          <select id="goal" name="goal" className="input">{(["licensed_engineer", "office_job"] as const).map((g) => <option key={g} value={g}>{t(`goals.${g}`)}</option>)}</select></div>
        <div><label htmlFor="doc" className="field-label">{t("diploma")}</label>
          <select id="doc" name="doc" className="input">{docs.map((d) => <option key={d.id} value={d.id}>{d.filename}</option>)}</select></div>
        <button className="btn btn-primary w-fit">{t("submit")}</button>
      </form>

      {result && (
        <div className="mt-6 grid gap-6" aria-live="polite">
          <Section title={t("evaluation")} id="ev-h">
            <div className="panel grid gap-2 p-4">
              <p className="text-[1.375rem] font-bold text-harbour">{t(`evaluations.${result.evaluation}`)}</p>
              <p lang="en">{result.why}</p>
              <p className="text-sm text-ink-soft">{[result.degree, result.field, result.country].filter(Boolean).join(" · ")}</p>
            </div>
          </Section>
          {result.licence_steps.length > 0 && (
            <Section title={t("steps")} id="st-h">
              <ol className="panel list-decimal grid gap-2 p-4 ps-10" lang="en">{result.licence_steps.map((s) => <li key={s}>{s}</li>)}</ol>
              {result.licence_url && <a className="flex min-h-11 items-center gap-1.5 font-semibold text-harbour" href={result.licence_url} target="_blank" rel="noreferrer"><ExternalLink className="icon-sm" aria-hidden="true" />{result.licence_url}</a>}
              <RuleSource rule={result.rule} />
            </Section>
          )}
        </div>
      )}

      <div className="mt-8 grid gap-6">
        <Section title={t("matches")} id="m-h">
          {!matches || matches.length === 0 ? <EmptyState text={t("noMatches")} /> : (
            <ul className="grid gap-2">{matches.map((m) => (
              <li key={m.id} className="panel flex min-h-14 items-center gap-3 rounded-[10px] px-4"><BriefcaseBusiness className="icon text-harbour" aria-hidden="true" /><span lang="en">{m.title}</span></li>
            ))}</ul>
          )}
        </Section>
        <div className="panel grid gap-2 p-4">
          <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" className="size-5" checked={consent} onChange={(e) => toggle(e.target.checked)} />{t("consent")}</label>
          <p className="text-sm text-ink-soft">{t("consentNote")}</p>
        </div>
      </div>
    </AppShell>
  );
}
