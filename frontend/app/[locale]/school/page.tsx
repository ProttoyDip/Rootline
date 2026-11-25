"use client";

import { MessageCircleHeart } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Loading, PageHeader, Section } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";

type Data = {
  rights: { title: string; points: string[]; source_url: string };
  children?: { id: string; name: string; age: number | null }[];
  pickup?: string | null;
  absences?: { person_id: string; day: string }[];
  nudges?: string[];
};

export default function SchoolPage() {
  const t = useTranslations("school");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [data, setData] = useState<Data | null>(null);
  const load = useCallback(() => api<Data>(`/school?locale=${locale}`).then(setData), [locale]);
  useEffect(() => { void load(); }, [load]);

  async function absent(personId: string, day: string) {
    await api("/school/absences", { method: "POST", json: { person_id: personId, date: day } });
    await load();
  }

  if (!data) return <AppShell><Loading /></AppShell>;
  return (
    <AppShell>
      <PageHeader title={t("title")} />
      <div className="grid gap-8">
        <section className="panel grid gap-3 p-4">
          <h2 className="text-[1.375rem] font-bold">{data.rights.title}</h2>
          <ul className="list-disc grid gap-2 ps-5">{data.rights.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <a className="text-sm font-semibold text-harbour" href={data.rights.source_url} target="_blank" rel="noreferrer">{tc("source")}</a>
          <p className="text-sm text-ink-soft">{tc("reviewPending")}</p>
        </section>

        {(data.nudges?.length ?? 0) > 0 && (
          <Section title={t("nudges")} id="n-h">
            {data.nudges!.map((n) => (
              <p key={n} className="panel flex items-start gap-3 p-4"><MessageCircleHeart className="icon text-harbour" aria-hidden="true" />{n}</p>
            ))}
          </Section>
        )}

        <Section title={t("pickup")} id="p-h">
          <p className="panel p-4">{data.pickup ?? "-"}</p>
        </Section>

        {data.children?.length === 0 ? <p>{t("noKids")}</p> : data.children?.map((k) => {
          const days = (data.absences ?? []).filter((a) => a.person_id === k.id);
          return (
            <Section key={k.id} title={k.name} id={`k-${k.id}`}>
              <form className="panel flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("day") as string; void absent(k.id, v); }}>
                <div className="grid gap-1"><label htmlFor={`d-${k.id}`} className="field-label">{t("absent")}</label><input id={`d-${k.id}`} name="day" type="date" required className="input" /></div>
                <button className="btn btn-quiet">{t("logAbsent")}</button>
              </form>
              {days.length > 0 && <p className="num text-sm text-ink-soft">{days.map((d) => fmtDate(locale, d.day)).join(", ")}</p>}
            </Section>
          );
        })}
      </div>
    </AppShell>
  );
}
