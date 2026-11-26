"use client";

import { AlertTriangle, Mic, PenLine, Printer, Square } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { AppShell, useMe } from "@/components/AppShell";
import { ErrorNote, PageHeader, Pill, Section } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { canRecord, MAX_SECONDS, startRecording } from "@/lib/voice";

type Flag = { kind: "name" | "date" | "number" | "pronoun"; source_token: string; back_token: string | null };
type Translation = { id: string; source_text: string; translated_text: string; back_translation: string; flags: Flag[]; status: string; signed_by: string | null; watermark: string | null };
const LANGS = ["en", "es", "bn", "ht", "ar"] as const;
const NAMES: Record<string, string> = { en: "English", es: "Español", bn: "বাংলা", ht: "Kreyòl", ar: "العربية" };

export default function TranslatePage() {
  const t = useTranslations("translate");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { me } = useMe();
  const [tr, setTr] = useState<Translation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const staff = me && ["caseworker", "accredited_rep", "attorney"].includes(me.role);
  const micOk = useSyncExternalStore(() => () => {}, canRecord, () => false);
  const [voice, setVoice] = useState<"idle" | "listening" | "working">("idle");
  const [heard, setHeard] = useState(false);
  const stopRef = useRef<(() => Promise<string>) | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fromRef = useRef<HTMLSelectElement>(null);

  async function stopVoice() {
    const stop = stopRef.current;
    if (!stop) return;
    stopRef.current = null;
    setVoice("working");
    try {
      const audio = await stop();
      const out = await api<{ text: string }>("/transcribe", { method: "POST", json: { audio, locale: fromRef.current?.value ?? locale } });
      if (textRef.current) textRef.current.value = [textRef.current.value.trim(), out.text].filter(Boolean).join(" ");
      setHeard(true);
      textRef.current?.focus();
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 503 ? tc("unavailable") : err.message) : t("voiceFailed"));
    } finally {
      setVoice("idle");
    }
  }

  async function startVoice() {
    setError(null);
    try {
      stopRef.current = await startRecording();
      setVoice("listening");
      setTimeout(() => void stopVoice(), MAX_SECONDS * 1000);
    } catch {
      setError(t("micBlocked"));
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      setTr(await api<Translation>("/translations", { method: "POST", json: { text: f.get("text"), source_locale: f.get("from"), target_locale: f.get("to") } }));
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 503 ? tc("unavailable") : err.message) : tc("error"));
    } finally {
      setBusy(false);
    }
  }

  async function sign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!tr) return;
    setTr(await api<Translation>(`/translations/${tr.id}/sign`, { method: "POST", json: { translator_name: f.get("translator"), attestation: f.get("attest") === "on" } }));
  }

  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <form onSubmit={submit} className="panel no-print grid gap-4 p-4">
        <div><label htmlFor="text" className="field-label">{t("text")}</label><textarea ref={textRef} id="text" name="text" className="input min-h-28" required maxLength={10000} /></div>
        {micOk && (
          <div className="flex flex-wrap items-center gap-3">
            {voice === "listening" ? (
              <button type="button" className="btn btn-primary" onClick={() => void stopVoice()}><Square className="icon" aria-hidden="true" />{t("voiceStop")}</button>
            ) : (
              <button type="button" className="btn btn-quiet" onClick={() => void startVoice()} disabled={voice === "working"}><Mic className="icon" aria-hidden="true" />{t("voiceStart")}</button>
            )}
            <span className="text-sm text-ink-soft" role="status" aria-live="polite">
              {voice === "listening" ? t("voiceListening") : voice === "working" ? t("voiceWorking") : heard ? t("voiceCheck") : ""}
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div><label htmlFor="from" className="field-label">{t("from")}</label>
            <select ref={fromRef} id="from" name="from" className="input" defaultValue={locale}>{LANGS.map((l) => <option key={l} value={l}>{NAMES[l]}</option>)}</select></div>
          <div><label htmlFor="to" className="field-label">{t("to")}</label>
            <select id="to" name="to" className="input" defaultValue={locale === "en" ? "es" : "en"}>{LANGS.map((l) => <option key={l} value={l}>{NAMES[l]}</option>)}</select></div>
        </div>
        <ErrorNote error={error} />
        <button className="btn btn-primary w-fit" disabled={busy}>{t("submit")}</button>
      </form>

      {tr && (
        <div className="mt-6 grid gap-6" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            {tr.status === "signed" ? <Pill tone="safe">{t("signed", { name: tr.signed_by ?? "" })}</Pill> : <Pill tone="caution">{tc("draft")}</Pill>}
          </div>
          <Section title={t("flags")} id="flags-h">
            {tr.flags.length === 0 ? <p>{t("noFlags")}</p> : (
              <ul className="grid gap-2">
                {tr.flags.map((f, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-3 rounded-[10px] border border-caution bg-caution-tint p-3">
                    <AlertTriangle className="icon text-caution" aria-hidden="true" />
                    <strong>{t(`flagKinds.${f.kind}`)}</strong>
                    <span className="num underline decoration-caution decoration-[3px] underline-offset-4">{f.source_token}</span>
                    {f.back_token && <span className="num text-sm text-ink-soft">({f.back_token})</span>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <div className="grid gap-4 md:grid-cols-2">
            <section className="panel watermark grid gap-2 p-4" data-watermark={tr.watermark ?? ""}>
              <h3 className="font-bold">{t("translation")}</h3>
              <p className="whitespace-pre-wrap">{tr.translated_text}</p>
            </section>
            <section className="panel grid gap-2 p-4">
              <h3 className="font-bold">{t("back")}</h3>
              <p className="whitespace-pre-wrap">{tr.back_translation}</p>
            </section>
          </div>
          {staff && tr.status !== "signed" && (
            <form onSubmit={sign} className="panel no-print grid gap-3 p-4">
              <h3 className="font-bold">{t("sign")}</h3>
              <div><label htmlFor="translator" className="field-label">{t("translator")}</label><input id="translator" name="translator" className="input" required minLength={2} /></div>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="attest" required />{t("attest")}</label>
              <button className="btn btn-primary w-fit"><PenLine className="icon" aria-hidden="true" />{t("sign")}</button>
            </form>
          )}
          <button className="btn btn-quiet no-print w-fit" onClick={() => window.print()}><Printer className="icon" aria-hidden="true" />{t("print")}</button>
        </div>
      )}
    </AppShell>
  );
}
