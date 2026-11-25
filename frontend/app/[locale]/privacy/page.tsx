"use client";

import { Download, EyeOff, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorNote, Loading, PageHeader, Pill, Section } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { clearAlerts } from "@/lib/offline";

type Data = {
  groups: { feature: string; items: { label: string; kind: string; detail?: string | null }[]; shared_with: string[] }[];
  audit: { actor: string; role: string; action: string; subject: string; reason: string; at: string }[];
  retention: Record<string, string>;
};

export default function PrivacyPage() {
  const t = useTranslations("privacy");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [exported, setExported] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void api<Data>("/me/data").then(setData); }, []);

  async function exportData() {
    const out = await api<{ export: unknown }>("/me/export", { method: "POST" });
    const blob = new Blob([JSON.stringify(out.export, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rootline-my-data.json";
    a.click();
    setExported(true);
  }

  async function del() {
    try {
      await api("/me", { method: "DELETE", json: { confirm, export_offered: exported } });
      await clearAlerts().catch(() => undefined);
      router.replace("/login");
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? t("deleteFirst") : e instanceof ApiError ? e.message : tc("error"));
    }
  }

  async function hide() {
    await api("/me/quick-hide", { method: "POST" }).catch(() => undefined);
    await clearAlerts().catch(() => undefined);
    try { localStorage.clear(); sessionStorage.clear(); } catch { /* blocked */ }
    window.location.replace("https://weather.com/");
  }

  if (!data) return <AppShell><Loading /></AppShell>;
  return (
    <AppShell>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="grid gap-8">
        {data.groups.map((g) => (
          <Section key={g.feature} title={t(`groups.${g.feature}` as never)} id={`g-${g.feature}`}>
            <div className="panel grid gap-2 p-4">
              <ul className="grid gap-1">{g.items.map((i, k) => <li key={k} className="flex flex-wrap justify-between gap-2"><span>{i.label}</span><span className="num text-sm text-ink-soft">{i.detail ?? i.kind}</span></li>)}</ul>
              <p className="text-sm"><strong>{t("sharedWith")}:</strong> {g.shared_with.length ? g.shared_with.join(", ") : t("nobody")}</p>
            </div>
          </Section>
        ))}

        <Section title={t("audit")} id="audit-h">
          {data.audit.length === 0 ? <p>{t("noAudit")}</p> : (
            <ul className="panel">
              {data.audit.slice(0, 20).map((a, i) => (
                <li key={i} className={`grid gap-0.5 px-4 py-3 ${i ? "border-t border-line" : ""}`}>
                  <span className="font-semibold">{a.actor} <span className="font-normal text-ink-soft">({a.role.replace("_", " ")})</span></span>
                  <span className="num text-sm text-ink-soft">{fmtDate(locale, a.at)} · {a.action} · {a.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={t("retention")} id="ret-h">
          <ul className="panel grid gap-1 p-4" lang="en">{Object.entries(data.retention).map(([k, v]) => <li key={k}>{k.replace("_", " ")}: {v}</li>)}</ul>
        </Section>

        <div className="grid gap-3 sm:grid-cols-3">
          <button className="btn btn-primary" onClick={exportData}><Download className="icon" aria-hidden="true" />{t("export")}</button>
          <button className="btn btn-quiet" onClick={hide}><EyeOff className="icon" aria-hidden="true" />{t("hide")}</button>
        </div>
        {exported && <p role="status"><Pill tone="safe">{t("exportReady")}</Pill></p>}
        <p className="text-sm text-ink-soft">{t("hideNote")}</p>

        <section className="panel grid gap-3 border-danger p-4">
          <h2 className="text-lg font-bold">{t("delete")}</h2>
          <p className="text-sm">{t("deleteFirst")}</p>
          <label htmlFor="del" className="field-label">{t("deleteConfirm")}</label>
          <input id="del" className="input max-w-xs" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          <ErrorNote error={error} />
          <button className="btn btn-danger w-fit" disabled={confirm !== "DELETE"} onClick={del}><Trash2 className="icon" aria-hidden="true" />{t("delete")}</button>
        </section>
      </div>
    </AppShell>
  );
}
