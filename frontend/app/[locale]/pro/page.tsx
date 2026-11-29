"use client";

import { AlertTriangle, BookOpen, CalendarClock, Check, EyeOff, FileCheck, FileText, FileX, Languages, Lock, Pencil, X, MessageCircle } from "lucide-react";
import { m } from "motion/react";
import { SPRING } from "@/components/Motion";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell, useMe } from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, Pill } from "@/components/ui";
import { RepThread, type ChatMessage } from "@/components/chat/RepThread";
import { Link } from "@/i18n/navigation";
import { api, ApiError, type Citation } from "@/lib/api";

type Factor = { name: "days_to_deadline" | "detention" | "missing_evidence" | "language" | "question"; value: string; points: number };
type Item = { id: string; case_id: string; client_label: string; case_kind: string; language: string; detained: boolean; score: number; factors: Factor[]; status: string; decided_at: string | null; note: string | null };
type Detail = Item & { summary: { text: string; citations: Citation[] }[]; dropped: number; summary_mode: string; chat: ChatMessage[] };

const FACTOR_ICON = { days_to_deadline: CalendarClock, detention: Lock, missing_evidence: FileX, language: Languages, question: MessageCircle } as const;
const FACTOR_TONE = { days_to_deadline: "caution", detention: "danger", missing_evidence: "caution", language: "neutral", question: "caution" } as const;

export default function QueuePage() {
  return <AppShell><Queue /></AppShell>;
}

function Queue() {
  const t = useTranslations("pro");
  const tc = useTranslations("common");
  const { me } = useMe();
  const [items, setItems] = useState<Item[] | null>(null);
  const [sel, setSel] = useState(0);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const table = useRef<HTMLTableElement>(null);
  const canDecide = me && ["accredited_rep", "attorney"].includes(me.role);

  const load = useCallback(() => api<Item[]>("/queue").then(setItems).catch((e) => setError(e instanceof ApiError ? e.message : tc("error"))), [tc]);
  useEffect(() => { void load(); }, [load]);

  const current = items?.[sel];
  useEffect(() => {
    if (!current) return;
    void api<Detail>(`/queue/${current.id}`).then(setDetail).catch(() => undefined);
  }, [current]);

  const decide = useCallback(async (decision: "approve" | "edit" | "reject") => {
    if (!current || !canDecide) return;
    if (decision === "edit" && !note.trim()) { setError(t("noteRequired")); return; }
    try {
      await api(`/queue/${current.id}/decision`, { method: "POST", json: { decision, note: note || null } });
      setToast(`${current.client_label}: ${decision === "approve" ? t("approved") : decision === "edit" ? t("editAction") : t("reject")}`);
      setNote("");
      setError(null);
      await load();
      setTimeout(() => setToast(null), 2500);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tc("error"));
    }
  }, [current, canDecide, note, load, t, tc]);

  function onKey(e: React.KeyboardEvent) {
    if (!items || (e.target as HTMLElement).tagName === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (k === "j") { setSel((s) => Math.min(items.length - 1, s + 1)); e.preventDefault(); }
    else if (k === "k") { setSel((s) => Math.max(0, s - 1)); e.preventDefault(); }
    else if (k === "a") { void decide("approve"); e.preventDefault(); }
    else if (k === "e") { void decide("edit"); e.preventDefault(); }
    else if (k === "r") { void decide("reject"); e.preventDefault(); }
  }

  if (!items) return <Loading />;
  if (items.length === 0) return <EmptyState text={t("empty")} />;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]" onKeyDown={onKey}>
      <section className="grid min-w-0 content-start gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[1.75rem] font-bold">{t("queue")}</h1>
          <p className="text-sm text-ink-soft">{t("keys")}</p>
        </div>
        <ErrorNote error={error} />
        <div className="panel overflow-x-auto">
          <table ref={table} tabIndex={0} aria-label={`${t("queue")}. ${t("keys")}`} className="w-full min-w-[640px] border-separate border-spacing-0 text-start">
            <thead>
              <tr className="text-sm text-ink-soft">
                {[t("score"), t("client"), t("why")].map((h) => <th key={h} scope="col" className="border-b border-rule px-4 py-3 text-start font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it.id} aria-selected={i === sel} onClick={() => { setSel(i); table.current?.focus(); }}
                  className={`cursor-pointer ${i === sel ? "bg-neel-tint" : ""}`}>
                  <td className={`px-4 py-3 align-top ${i ? "border-t border-rule" : ""} ${i === sel ? "shadow-[inset_4px_0_0_var(--neel)] rtl:shadow-[inset_-4px_0_0_var(--neel)]" : ""}`}>
                    <span className="num text-[1.375rem] font-bold">{it.score}</span>
                  </td>
                  <td className={`px-4 py-3 align-top ${i ? "border-t border-rule" : ""}`}>
                    <span className="block font-semibold">{it.client_label}</span>
                    <span className="text-sm text-ink-soft">{it.case_kind.replace("_", " ")}</span>
                    {it.status !== "open" && <span className="ms-2"><Pill tone="safe">{it.status}</Pill></span>}
                  </td>
                  <td className={`px-4 py-3 align-top ${i ? "border-t border-rule" : ""}`}>
                    <div className="flex flex-wrap gap-1.5">
                      {it.factors.map((f) => (
                        <Pill key={f.name} tone={f.name === "days_to_deadline" && Number(f.value) > 10 ? "neutral" : FACTOR_TONE[f.name]} icon={FACTOR_ICON[f.name]}>
                          {t(`factors.${f.name}`, { value: f.value })} +{f.points}
                        </Pill>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <aside aria-labelledby="drawer-title" className="panel grid content-start gap-4 p-5">
        {!detail || detail.id !== current?.id ? <Loading /> : (
          <m.div key={detail.id} className="grid gap-4" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={SPRING}>
            <div>
              <h2 id="drawer-title" className="text-[1.375rem] font-bold">{detail.client_label}</h2>
              <p className="text-sm text-ink-soft">{detail.case_kind.replace("_", " ")} · {detail.language}{detail.detained ? " · detained" : ""}</p>
            </div>
            <div className="grid gap-2">
              <h3 className="font-bold">{t("summary")}</h3>
              <ul className="grid gap-3" lang="en">
                {detail.summary.map((s, i) => (
                  <li key={i} className="leading-relaxed">
                    {s.text}
                    {s.citations.map((c, k) => (
                      <span key={k} className="ms-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-neel-tint px-2 text-[13px] font-semibold text-neel align-[1px]">
                        {c.kind === "document" ? <FileText className="icon-sm" aria-hidden="true" /> : <BookOpen className="icon-sm" aria-hidden="true" />}
                        {c.label}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
              <p className="flex items-start gap-2 text-sm text-ink-soft"><EyeOff className="icon-sm mt-0.5" aria-hidden="true" />{t("dropped", { count: detail.dropped })}</p>
            </div>
            {detail.chat.length > 0 && (
              <RepThread key={detail.id} itemId={detail.id} messages={detail.chat} canReply={Boolean(canDecide)}
                onSent={(m) => setDetail((d) => (d ? { ...d, chat: [...d.chat, m] } : d))} />
            )}
            <Link className="btn btn-quiet w-fit" href={`/preflight?case=${detail.case_id}`}><FileCheck className="icon" aria-hidden="true" />{t("preflight")}</Link>
            {canDecide ? (
              <div className="grid gap-3">
                <label htmlFor="note" className="field-label">{t("note")}</label>
                <textarea id="note" className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-primary min-h-11" onClick={() => decide("approve")}><Check className="icon" aria-hidden="true" />{t("approve")}</button>
                  <button className="btn btn-quiet min-h-11" onClick={() => decide("edit")}><Pencil className="icon" aria-hidden="true" />{t("editAction")}</button>
                  <button className="btn btn-quiet min-h-11" onClick={() => decide("reject")}><X className="icon" aria-hidden="true" />{t("reject")}</button>
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-ink-soft"><AlertTriangle className="icon-sm" aria-hidden="true" />{tc("askRep")}</p>
            )}
            <p className="border-t border-rule pt-3 text-sm text-ink-soft">{t("audited")}</p>
          </m.div>
        )}
      </aside>
      {toast && <div role="status" className="fixed bottom-6 end-6 z-50 rounded-[10px] bg-ink px-4 py-3 text-sm text-paper shadow-[var(--shadow-lift)]">{toast}</div>}
    </div>
  );
}
