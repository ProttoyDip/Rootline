"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell, useMe } from "@/components/AppShell";
import { AskRep, Loading, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { api, type RuleRef } from "@/lib/api";

type Result = { person_id: string; person_label: string; program: string; result: "likely_eligible" | "likely_not_eligible" | "ask_representative"; rule: RuleRef; note?: string };
type Data = { results: Result[]; public_charge: { title: string; points: string[]; source_url: string }; who_sees: string; who_sees_source: string };

export default function BenefitsPage() {
  const t = useTranslations("benefits");
  const tc = useTranslations("common");
  const { me } = useMe();
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => { if (me?.household_id) void api<Data>(`/benefits/${me.household_id}`).then(setData); }, [me]);

  const tone = { likely_eligible: "safe", likely_not_eligible: "neutral", ask_representative: "caution" } as const;
  const people = data ? [...new Map(data.results.map((r) => [r.person_id, r.person_label])).entries()] : [];
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      {!data ? <Loading /> : (
        <div className="grid gap-8">
          {people.map(([pid, name]) => (
            <Section key={pid} title={name} id={`p-${pid}`}>
              <ul className="grid gap-2">
                {data.results.filter((r) => r.person_id === pid).map((r) => (
                  <li key={r.program} className="panel grid gap-1 rounded-[10px] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{r.program}</span>
                      <Pill tone={tone[r.result]}>{t(`results.${r.result}`)}</Pill>
                    </div>
                    {r.note && <span className="text-sm text-ink-soft" lang="en">{r.note}</span>}
                    <RuleSource rule={r.rule} />
                  </li>
                ))}
              </ul>
            </Section>
          ))}
          <Section title={t("publicCharge")} id="pc-h">
            <div className="panel grid gap-2 p-4">
              <ul className="list-disc grid gap-1 ps-5">{data.public_charge.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <a className="text-sm font-semibold text-harbour" href={data.public_charge.source_url} target="_blank" rel="noreferrer">{tc("source")}</a>
              <p className="text-sm text-ink-soft">{tc("reviewPending")}</p>
            </div>
          </Section>
          <Section title={t("whoSees")} id="ws-h">
            <div className="panel grid gap-2 p-4">
              <p lang="en">{data.who_sees}</p>
              <a className="text-sm font-semibold text-harbour" href={data.who_sees_source} target="_blank" rel="noreferrer">{tc("source")}</a>
            </div>
          </Section>
          <AskRep />
        </div>
      )}
    </AppShell>
  );
}
