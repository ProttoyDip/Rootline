"use client";

import { ExternalLink, Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, PageHeader, Pill, Section } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fmtDate, fmtTime } from "@/lib/format";

type Check = { id: string; checked_at: string; result: string; facility: string | null; note: string | null; changed: boolean };
type Data = { checks: Check[]; locator_url: string; scripts: string[]; scripts_source: string; note: string };

export default function FamilyPage() {
  const t = useTranslations("family");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<{ changed: boolean } | null>(null);

  const load = useCallback(() => api<Data>("/locator-checks").then(setData).catch((e) => setError(e instanceof ApiError ? e.message : tc("error"))), [tc]);
  useEffect(() => { void load(); }, [load]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const out = await api<{ changed: boolean }>("/locator-checks", { method: "POST", json: { result: f.get("result"), facility: f.get("facility") || null, note: f.get("note") || null } });
    setLast(out);
    e.currentTarget.reset();
    await load();
  }

  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ErrorNote error={error} />
      {!data ? <Loading /> : (
        <div className="grid gap-8">
          <a className="btn btn-primary w-fit" href={data.locator_url} target="_blank" rel="noreferrer"><ExternalLink className="icon" aria-hidden="true" />{t("openLocator")}</a>
          <p className="text-sm text-ink-soft">{t("neverAutomatic")}</p>

          <Section title={t("log")} id="log-h">
            <form onSubmit={submit} className="panel grid gap-4 p-4">
              <fieldset className="grid gap-2">
                <legend className="field-label">{t("result")}</legend>
                {(["not_found", "found", "moved"] as const).map((r) => (
                  <label key={r} className="flex min-h-11 items-center gap-2"><input type="radio" name="result" value={r} required defaultChecked={r === "not_found"} />{t(`results.${r}`)}</label>
                ))}
              </fieldset>
              <div><label htmlFor="facility" className="field-label">{t("facility")}</label><input id="facility" name="facility" className="input" /></div>
              <div><label htmlFor="note" className="field-label">{t("note")}</label><textarea id="note" name="note" className="input min-h-20" /></div>
              <button className="btn btn-primary w-fit">{t("submit")}</button>
              {last?.changed && <p role="status"><Pill tone="caution">{t("changed")}</Pill></p>}
            </form>
          </Section>

          <Section title={t("checks")} id="checks-h">
            {data.checks.length === 0 ? <EmptyState text={t("noChecks")} /> : (
              <ul className="panel">
                {data.checks.map((c, i) => (
                  <li key={c.id} className={`grid gap-1 px-4 py-3 ${i ? "border-t border-rule" : ""}`}>
                    <span className="flex flex-wrap items-center gap-2 font-semibold">{t(`results.${c.result}` as never)}{c.facility && `: ${c.facility}`}{c.changed && <Pill tone="caution">{t("changed")}</Pill>}</span>
                    <span className="num text-sm text-ink-soft">{fmtDate(locale, c.checked_at)} {fmtTime(locale, c.checked_at)}</span>
                    {c.note && <span className="text-sm">{c.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={t("scripts")} id="scripts-h">
            <ol className="panel list-decimal grid gap-2 p-4 ps-10" lang="en">
              {data.scripts.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </Section>

          <button className="btn btn-quiet no-print w-fit" onClick={() => window.print()}><Printer className="icon" aria-hidden="true" />{t("packet")}</button>
        </div>
      )}
    </AppShell>
  );
}
