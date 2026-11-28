"use client";

import { Send, Siren } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { HelperMark } from "@/components/HelperMark";
import type { EntityState } from "@/components/world/entity";
import { HelperWorld } from "@/components/world/World";
import { ErrorNote, PageHeader, Pill } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api";

type Out = { emergency: boolean; routed: boolean; message: string };

/** Rootline never answers a question about someone's case. It routes it to a person (CLAUDE.md). */
export default function AskPage() {
  const t = useTranslations("ask");
  const tc = useTranslations("common");
  const [out, setOut] = useState<Out | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  // The page's own flags, most urgent first. "medical" is the step-back look once a person has the question.
  const state: EntityState = out?.emergency ? "emergency" : busy ? "thinking" : error ? "error" : out?.routed ? "medical" : typing ? "typing" : "idle";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = new FormData(e.currentTarget).get("q");
    setBusy(true);
    try {
      setOut(await api<Out>("/questions", { method: "POST", json: { text } }));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tc("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="flex items-start gap-4">
        <HelperMark state={state} />
        <PageHeader title={t("title")} intro={t("intro")} />
      </div>
      {/* The words sit on an opaque card; the light shows only around it. */}
      <div className="relative rounded-[20px] p-3 sm:p-6">
        <HelperWorld state={state} />
        <div className="relative">
      {out?.emergency ? (
        <div role="alert" className="grid gap-3 rounded-[16px] bg-red-fill p-5 text-on-red">
          <p className="flex items-center gap-2 text-[1.375rem] font-bold"><Siren className="icon" aria-hidden="true" />{t("emergency")}</p>
          <Link href="/emergency" className="btn w-fit bg-paper text-ink">{t("openEmergency")}</Link>
        </div>
      ) : out?.routed ? (
        <p role="status" className="panel p-4"><Pill tone="safe">{t("sent")}</Pill></p>
      ) : (
        <form onSubmit={submit} onInput={() => setTyping(true)} onBlur={() => setTyping(false)} className="panel grid gap-4 p-4">
          <label htmlFor="q" className="field-label">{t("label")}</label>
          <textarea id="q" name="q" className="input min-h-32" required minLength={2} maxLength={2000} />
          <ErrorNote error={error} />
          <button className="btn btn-primary w-fit" disabled={busy}><Send className="icon mirror" aria-hidden="true" />{t("submit")}</button>
        </form>
      )}
        </div>
      </div>
    </AppShell>
  );
}
