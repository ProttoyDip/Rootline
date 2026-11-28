"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { EmptyState, Loading, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { api, type RuleRef } from "@/lib/api";
import { fmtDate } from "@/lib/format";

type Permit = { person_label: string; category: string; expires_on: string; file_by: string | null; days_left: number; state: "ok" | "file_now" | "expired" | "check_official"; rule: RuleRef };
type Match = { candidate: string; degree: string; field: string; country: string; role_title: string };
type Role = { id: string; title: string; field: string };

export default function EmployerPage() {
  const t = useTranslations("employer");
  const tp = useTranslations("permit");
  const locale = useLocale();
  const [rows, setRows] = useState<Permit[] | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const load = useCallback(async () => {
    setRows(await api<Permit[]>("/permit-radar"));
    setMatches(await api<Match[]>("/matches"));
    setRoles(await api<Role[]>("/roles"));
  }, []);
  useEffect(() => {
    Promise.all([api<Permit[]>("/permit-radar"), api<Match[]>("/matches"), api<Role[]>("/roles")])
      .then(([p, m, r]) => { setRows(p); setMatches(m); setRoles(r); });
  }, []);

  async function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await api("/roles", { method: "POST", json: { title: f.get("title"), field: f.get("field") } });
    e.currentTarget.reset();
    await load();
  }

  const tone = { ok: "safe", file_now: "caution", expired: "danger", check_official: "caution" } as const;
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      {!rows ? <Loading /> : (
        <div className="grid gap-8">
          {rows.length === 0 ? <EmptyState text={t("none")} /> : (
            <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label={t("title")}>
              <table className="w-full min-w-[520px] border-separate border-spacing-0 text-start">
                <thead><tr className="text-sm text-ink-soft">{[t("employee"), t("expires"), t("status")].map((h) => <th key={h} scope="col" className="border-b border-rule px-4 py-3 text-start font-semibold">{h}</th>)}</tr></thead>
                <tbody>{rows.map((r, i) => (
                  <tr key={i}>
                    <td className={`px-4 py-3 ${i ? "border-t border-rule" : ""}`}><span className="font-semibold">{r.person_label}</span> <span className="text-sm text-ink-soft">{r.category}</span></td>
                    <td className={`num px-4 py-3 ${i ? "border-t border-rule" : ""}`}>{fmtDate(locale, r.expires_on)}<br /><span className="text-sm text-ink-soft">{r.file_by && tp("fileBy", { date: fmtDate(locale, r.file_by) })}</span></td>
                    <td className={`px-4 py-3 ${i ? "border-t border-rule" : ""}`}><Pill tone={tone[r.state]}>{tp(`states.${r.state}`)}</Pill></td>
                  </tr>
                ))}</tbody>
              </table>
              {rows[0] && <div className="px-4 pb-2"><RuleSource rule={rows[0].rule} /></div>}
            </div>
          )}

          <Section title={t("matches")} id="m-h">
            {matches.length === 0 ? <EmptyState text={t("noMatches")} /> : (
              <ul className="grid gap-2">{matches.map((m, i) => (
                <li key={i} className="panel grid gap-0.5 rounded-[10px] p-3"><span className="font-semibold">{m.candidate}</span><span className="text-sm text-ink-soft">{m.degree} · {m.field.replace("_", " ")} · {m.country} · {m.role_title}</span></li>
              ))}</ul>
            )}
          </Section>

          <Section title={t("roles")} id="r-h">
            <ul className="grid gap-1">{roles.map((r) => <li key={r.id}>{r.title} <span className="text-sm text-ink-soft">({r.field})</span></li>)}</ul>
            <form onSubmit={post} className="panel grid gap-3 p-4 sm:grid-cols-3 sm:items-end">
              <div><label htmlFor="title" className="field-label">{t("roleTitle")}</label><input id="title" name="title" required className="input" /></div>
              <div><label htmlFor="field" className="field-label">{t("roleField")}</label><input id="field" name="field" required className="input" /></div>
              <button className="btn btn-primary">{t("post")}</button>
            </form>
          </Section>
        </div>
      )}
    </AppShell>
  );
}
