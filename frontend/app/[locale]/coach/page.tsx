"use client";

import { Check, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { AskRep, PageHeader, Pill, RuleSource, Section } from "@/components/ui";
import { api, type RuleRef } from "@/lib/api";
import { fmtDate } from "@/lib/format";

type State = { session_id: string; asked: number; correct: number; wrong: number; finished: boolean; outcome: "pass" | "fail" | null; question: string | null; rule: RuleRef; last?: { correct: boolean; accepted: string } };
type Lesson = { lesson: string | null; event: string | null; message?: string };
type Nat = { earliest_file_on: string; days_abroad: number; long_trips: string[][]; rule: RuleRef };

export default function CoachPage() {
  const t = useTranslations("coach");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [s, setS] = useState<State | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [nat, setNat] = useState<Nat | null>(null);

  async function answer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!s) return;
    const f = new FormData(e.currentTarget);
    e.currentTarget.reset();
    setS(await api<State>("/coach/answer", { method: "POST", json: { session_id: s.session_id, text: f.get("a") } }));
  }

  async function calc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setNat(await api<Nat>("/citizenship/eligibility-date", { method: "POST", json: { resident_since: f.get("since"), married_to_citizen: f.get("married") === "on", trips: [] } }));
  }

  return (
    <AppShell>
      <PageHeader title={t("title")} />
      <div className="grid gap-10">
        <Section title={t("civics")} id="civ-h">
          <p className="text-ink-soft">{t("civicsIntro")}</p>
          <p className="text-sm text-ink-soft">{t("typed")}</p>
          {!s ? (
            <button className="btn btn-primary w-fit" onClick={async () => setS(await api<State>("/coach/session", { method: "POST", json: { mode: "civics" } }))}>{t("start")}</button>
          ) : (
            <div className="panel grid gap-4 p-4" aria-live="polite">
              <p className="num text-sm font-semibold text-ink-soft">{t("score", { correct: s.correct, wrong: s.wrong })} · {s.asked}/20</p>
              {s.last && (s.last.correct ? <Pill tone="safe" icon={Check}>{t("right")}</Pill> : <p className="flex items-start gap-2 text-caution"><X className="icon" aria-hidden="true" />{t("wrong", { answer: s.last.accepted })}</p>)}
              {s.finished ? (
                <>
                  <p className={`text-[1.375rem] font-bold ${s.outcome === "pass" ? "text-safe" : "text-caution"}`}>{s.outcome === "pass" ? t("pass") : t("fail")}</p>
                  <button className="btn btn-quiet w-fit" onClick={() => setS(null)}>{t("start")}</button>
                </>
              ) : (
                <form onSubmit={answer} className="grid gap-3">
                  <p className="text-[1.375rem] font-semibold" lang="en">{s.question}</p>
                  <label htmlFor="a" className="field-label">{t("answer")}</label>
                  <input id="a" name="a" className="input" required autoComplete="off" lang="en" />
                  <button className="btn btn-primary w-fit">{t("submit")}</button>
                </form>
              )}
              <RuleSource rule={s.rule} />
            </div>
          )}
        </Section>

        <Section title={t("english")} id="en-h">
          <button className="btn btn-quiet w-fit" onClick={async () => setLesson(await api<Lesson>("/coach/session", { method: "POST", json: { mode: "situation_english" } }).catch(() => ({ lesson: null, event: null, message: "ai_unavailable" })))}>{t("lesson")}</button>
          {lesson && (lesson.lesson
            ? <div className="panel grid gap-2 p-4"><p className="font-semibold" lang="en">{lesson.event}</p><p className="whitespace-pre-wrap" lang="en">{lesson.lesson}</p></div>
            : <p>{lesson.message === "no_upcoming_events" ? t("noEvents") : tc("unavailable")}</p>)}
        </Section>

        <Section title={t("citizenship")} id="cz-h">
          <form onSubmit={calc} className="panel grid gap-3 p-4">
            <div className="max-w-xs"><label htmlFor="since" className="field-label">{t("since")}</label><input id="since" name="since" type="date" required className="input" /></div>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="married" />{t("married")}</label>
            <button className="btn btn-primary w-fit">{t("calc")}</button>
          </form>
          {nat && (
            <div className="panel grid gap-2 p-4" aria-live="polite">
              <p className="num text-[1.375rem] font-bold text-harbour">{t("earliest", { date: fmtDate(locale, nat.earliest_file_on) })}</p>
              <p className="num">{t("abroad", { days: nat.days_abroad })}</p>
              {nat.long_trips.length > 0 && <p className="text-caution">{t("longTrip")}</p>}
              <RuleSource rule={nat.rule} />
            </div>
          )}
          <AskRep />
        </Section>
      </div>
    </AppShell>
  );
}
