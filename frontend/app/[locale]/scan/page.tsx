"use client";

import { ScanLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorNote, PageHeader } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { api, ApiError, type Doc } from "@/lib/api";

const KINDS = ["court_notice", "uscis_notice", "work_permit", "passport", "birth_certificate", "diploma", "transcript", "pay_stub", "other"];

export default function ScanPage() {
  const t = useTranslations("scan");
  const tc = useTranslations("common");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return setError(t("manual"));
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/documents", { method: "POST", body: form });
      const doc = (await res.json()) as Doc & { message?: string };
      if (!res.ok) throw new ApiError(res.status, "upload", doc.message ?? tc("error"));
      if (doc.duplicate_of) return router.push(`/documents/${doc.duplicate_of}?dup=1`);
      await api(`/documents/${doc.id}/read`, { method: "POST" }).catch(() => undefined);
      router.push(`/documents/${doc.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tc("error"));
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <form onSubmit={submit} className="panel grid gap-5 p-5">
        <div>
          <label htmlFor="kind" className="field-label">{t("kind")}</label>
          <select id="kind" name="kind" className="input" defaultValue="court_notice">
            {KINDS.map((k) => <option key={k} value={k}>{t(`kinds.${k}` as never)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="file" className="field-label">{t("file")}</label>
          <input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain" capture="environment" className="input py-2" required />
        </div>
        <ErrorNote error={error} />
        <button className="btn btn-primary" disabled={busy} aria-busy={busy}>
          <ScanLine className="icon" aria-hidden="true" />
          {busy ? t("reading") : t("submit")}
        </button>
        {busy && <p role="status" aria-live="polite" className="text-sm text-ink-soft">{t("reading")}</p>}
      </form>
    </AppShell>
  );
}
