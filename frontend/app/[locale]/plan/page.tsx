"use client";

import { Check, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { AskRep, ErrorNote, Loading, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { RootLine } from "@/components/RootLine";
import { api, ApiError, type RuleRef } from "@/lib/api";

type Item = { id: string; label: string; url: string | null; done: boolean; value: string | null };
type Plan = { state: string; state_name: string; rule: RuleRef; items: Item[]; done: number; total: number };
type Card = { household: string; people: { name: string; relation: string; a_number: string | null }[]; caregiver: string | null; contacts: string | null; note: string };
type Share = { id: string; grantee: string; scope: string };

export default function PlanPage() {
  const t = useTranslations("plan");
  const tc = useTranslations("common");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [shares, setShares] = useState<Share[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPlan(await api<Plan>("/family-plan"));
    setCard(await api<Card>("/emergency-card"));
    setShares(await api<Share[]>("/shares"));
  }, []);
  useEffect(() => {
    Promise.all([api<Plan>("/family-plan"), api<Card>("/emergency-card"), api<Share[]>("/shares")])
      .then(([p, c, s]) => { setPlan(p); setCard(c); setShares(s); });
  }, []);

  async function update(id: string, body: { done?: boolean; value?: string }) {
    setPlan(await api<Plan>(`/family-plan/items/${id}`, { method: "PUT", json: body }));
    setCard(await api<Card>("/emergency-card"));
  }

  async function share(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    try {
      for (const scope of ["family_plan", "emergency_card"]) await api("/shares", { method: "POST", json: { grantee_email: email, scope } });
      setShares(await api<Share[]>("/shares"));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tc("error"));
    }
  }

  if (!plan || !card) return <AppShell><Loading /></AppShell>;
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")}>
        <p className="font-semibold">{t("progress", { done: plan.done, total: plan.total })} · {plan.state_name}</p>
      </PageHeader>
      <div className="grid gap-8">
        <div className="panel no-print p-4">
          <RootLine
            label={t("title")}
            items={plan.items.map((it) => ({
              key: it.id,
              done: it.done,
              content: <PlanStep item={it} onUpdate={update} />,
            }))}
          />
          <RuleSource rule={plan.rule} />
        </div>

        <Section title={t("card")} id="card-h">
          <div className="panel grid gap-2 p-4" lang="en">
            <p className="text-lg font-bold">{card.household}</p>
            <ul className="grid gap-1">{card.people.map((p) => <li key={p.name}>{p.name} ({p.relation}){p.a_number ? ` · ${p.a_number}` : ""}</li>)}</ul>
            {card.caregiver && <p><strong>Caregiver:</strong> {card.caregiver}</p>}
            {card.contacts && <p><strong>Contacts:</strong> {card.contacts}</p>}
            <p className="text-sm text-ink-soft">{card.note}</p>
          </div>
          <button className="btn btn-quiet no-print w-fit" onClick={() => window.print()}><Printer className="icon" aria-hidden="true" />{t("print")}</button>
        </Section>

        <Section title={t("sharedWith")} id="share-h">
          <ul className="grid gap-1">{[...new Set(shares.map((s) => s.grantee))].map((g) => <li key={g}><Pill tone="safe">{g}</Pill></li>)}</ul>
          <form onSubmit={share} className="panel no-print grid gap-3 p-4">
            <label htmlFor="share-email" className="field-label">{t("shareEmail")}</label>
            <input id="share-email" name="email" type="email" required className="input" />
            <ErrorNote error={error} />
            <button className="btn btn-primary w-fit">{t("shareSubmit")}</button>
          </form>
        </Section>
        <AskRep />
      </div>
    </AppShell>
  );
}

function PlanStep({ item, onUpdate }: { item: Item; onUpdate: (id: string, body: { done?: boolean; value?: string }) => Promise<void> }) {
  const t = useTranslations("plan");
  const tc = useTranslations("common");
  const [value, setValue] = useState(item.value ?? "");
  return (
    <div className="grid gap-2 pb-2">
      <span className="font-semibold" lang="en">{item.label}</span>
      {item.url && <a className="text-sm text-harbour" href={item.url} target="_blank" rel="noreferrer">{tc("source")}</a>}
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`v-${item.id}`}>{t("value")}</label>
        <input id={`v-${item.id}`} className="input max-w-xs" placeholder={t("value")} value={value} onChange={(e) => setValue(e.target.value)}
          onBlur={() => value !== (item.value ?? "") && onUpdate(item.id, { value })} />
        <button className={`btn min-h-11 ${item.done ? "btn-quiet" : "btn-primary"}`} onClick={() => onUpdate(item.id, { done: !item.done })}>
          {item.done ? t("markOpen") : <><Check className="icon-sm" aria-hidden="true" />{t("markDone")}</>}
        </button>
      </div>
    </div>
  );
}
