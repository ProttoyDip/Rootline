"use client";

import { Bell, Check, Pencil, Quote } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorNote, Loading, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { api, ApiError, type Deadline, type Doc, type Field } from "@/lib/api";
import { fmtDate } from "@/lib/format";

const DATE_FIELDS = new Set(["hearing_date", "date_of_birth", "expiry_date"]);

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const dup = useSearchParams().get("dup");
  const t = useTranslations("scan");
  const td = useTranslations("deadline");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [deadline, setDeadline] = useState<Deadline | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<Doc>(`/documents/${id}`);
      setDoc(d);
      const dls = await api<Deadline[]>("/deadlines");
      setDeadline(dls.find((x) => x.source_document_id === id) ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tc("error"));
    }
  }, [id, tc]);
  useEffect(() => {
    let live = true;
    Promise.all([api<Doc>(`/documents/${id}`), api<Deadline[]>("/deadlines")])
      .then(([d, dls]) => { if (live) { setDoc(d); setDeadline(dls.find((x) => x.source_document_id === id) ?? null); } })
      .catch((e) => { if (live) setError(e instanceof ApiError ? e.message : tc("error")); });
    return () => { live = false; };
  }, [id, tc]);

  async function saveField(name: string, value: string) {
    const out = await api<Doc>(`/documents/${id}/fields/${name}`, { method: "PUT", json: { value } });
    setDoc(out);
    if (out.deadline) setDeadline(out.deadline);
  }

  async function savePlan(plan: string) {
    if (!deadline) return;
    setDeadline(await api<Deadline>(`/deadlines/${deadline.id}/confirm`, { method: "POST", json: { travel_plan: plan } }));
  }

  if (error) return <AppShell><ErrorNote error={error} onRetry={load} /></AppShell>;
  if (!doc) return <AppShell><Loading /></AppShell>;

  const manual = doc.status === "failed" || doc.fields.length === 0;
  const fields = manual && ["court_notice", "uscis_notice"].includes(doc.kind)
    ? [{ name: "hearing_date", value: null, confidence: 0, needs_check: true, reason: "not_found", source_span: null, confirmed_by: null },
       { name: "hearing_time", value: null, confidence: 0, needs_check: true, reason: "not_found", source_span: null, confirmed_by: null }] as Field[]
    : doc.fields;

  return (
    <AppShell>
      <PageHeader title={t(`kinds.${doc.kind}` as never)} intro={doc.filename} />
      {dup && <p role="status" className="mb-4 rounded-[10px] border border-line bg-surface p-3">{t("duplicate")}</p>}
      {manual && <p role="status" className="mb-4 rounded-[10px] border border-caution bg-caution-tint p-3">{t("manual")}</p>}

      <Section title={t("result")} id="fields-h">
        <p className="text-sm text-ink-soft" aria-live="polite">{t("readBy", { mode: t(`modes.${doc.read_mode ?? "manual"}` as never) })}</p>
        <ul className="grid gap-2">
          {fields.map((f) => <FieldRow key={f.name} field={f} onSave={saveField} />)}
        </ul>
      </Section>

      {deadline && (
        <div className="mt-8 grid gap-6">
          <Section title={td("reminders")} id="rem-h">
            <div className="panel grid gap-3 p-4" aria-live="polite">
              <p className="font-semibold">
                {deadline.title} · <span className="num">{fmtDate(locale, deadline.due_at, true)}</span>
              </p>
              {deadline.reminders.length === 0 ? (
                <p className="text-ink-soft">{t("remindersWait")}</p>
              ) : (
                <>
                  <p>{t("remindersCreated", { count: deadline.reminders.length })}</p>
                  <ul className="grid gap-2">
                    {deadline.reminders.map((r) => (
                      <li key={r.id} className="flex items-start gap-3 rounded-[10px] border border-line p-3">
                        <Bell className="icon mt-0.5 text-harbour" aria-hidden="true" />
                        <span className="grid gap-1">
                          <span className="font-semibold">{td(`offsets.${r.offset}` as never)}</span>
                          <span className="num text-sm text-ink-soft">{fmtDate(locale, r.send_at, true)}</span>
                          <span className="text-sm">{r.consequence}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <RuleSource rule={deadline.rule} />
            </div>
          </Section>
          {deadline.status === "confirmed" && <PlanBox initial={deadline.travel_plan ?? ""} onSave={savePlan} />}
        </div>
      )}
    </AppShell>
  );
}

function PlanBox({ initial, onSave }: { initial: string; onSave: (v: string) => Promise<void> }) {
  const td = useTranslations("deadline");
  const tc = useTranslations("common");
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(false);
  return (
    <section id="plan" className="panel grid gap-3 p-4">
      <label htmlFor="plan-input" className="text-lg font-bold">{td("plan")}</label>
      <textarea id="plan-input" className="input min-h-24" placeholder={td("planPlaceholder")} value={value}
        onChange={(e) => { setValue(e.target.value); setSaved(false); }} />
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" onClick={async () => { await onSave(value); setSaved(true); }}>{tc("save")}</button>
        {saved && <span role="status"><Pill tone="safe">{tc("saved")}</Pill></span>}
      </div>
    </section>
  );
}

function FieldRow({ field, onSave }: { field: Field; onSave: (name: string, value: string) => Promise<void> }) {
  const tf = useTranslations("field");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(field.value ?? "");
  const [showSpan, setShowSpan] = useState(false);
  const label = tf(field.name as never);
  const display = field.value && DATE_FIELDS.has(field.name) ? fmtDate(locale, field.value) : field.value;
  const inputType = DATE_FIELDS.has(field.name) ? "date" : field.name === "hearing_time" ? "time" : "text";
  const needs = field.needs_check;

  return (
    <li className={`panel grid gap-2 rounded-[10px] p-3 ${needs ? "border-caution" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink-soft">{label}</span>
        {field.confirmed_by ? <Pill tone="safe">{tc("confirmed")}</Pill> : needs ? <Pill tone="caution">{tc("needsCheck")}</Pill> : <Pill tone="safe">{tc("confirmed")}</Pill>}
      </div>
      {!editing ? (
        <>
          <p className="num text-lg font-semibold">{display ?? <span className="text-ink-soft">{tf("notFound")}</span>}</p>
          {needs && field.reason && <p className="text-sm text-caution">{tf(`reasons.${field.reason}` as never)}</p>}
          {field.source_span && (
            <button className="flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-harbour" onClick={() => setShowSpan((s) => !s)} aria-expanded={showSpan}>
              <Quote className="icon-sm" aria-hidden="true" />{tf("fromPage")}
            </button>
          )}
          {showSpan && field.source_span && <blockquote className="rounded-md border-s-4 border-line-strong bg-paper p-2 text-sm">{field.source_span.text}</blockquote>}
          <div className="flex flex-wrap gap-2">
            {needs && field.value && (
              <button className="btn btn-primary min-h-11" onClick={() => onSave(field.name, field.value as string)}>
                <Check className="icon-sm" aria-hidden="true" />{tf("confirmIt")}
              </button>
            )}
            <button className="btn btn-quiet min-h-11" onClick={() => setEditing(true)}>
              <Pencil className="icon-sm" aria-hidden="true" />{tc("edit")}
            </button>
          </div>
        </>
      ) : (
        <form className="grid gap-2" onSubmit={async (e) => { e.preventDefault(); await onSave(field.name, value); setEditing(false); }}>
          <label htmlFor={`f-${field.name}`} className="text-sm">{tf("typeIt")}</label>
          <input id={`f-${field.name}`} className="input" type={inputType} value={value} onChange={(e) => setValue(e.target.value)} required />
          <div className="flex gap-2">
            <button className="btn btn-primary min-h-11">{tc("save")}</button>
            <button type="button" className="btn btn-quiet min-h-11" onClick={() => setEditing(false)}>{tc("cancel")}</button>
          </div>
        </form>
      )}
    </li>
  );
}
