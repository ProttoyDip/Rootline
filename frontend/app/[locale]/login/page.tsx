"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorNote } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError, type Me } from "@/lib/api";

export default function LoginPage() {
  const t = useTranslations("login");
  const ta = useTranslations("account");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const me = await api<Me>("/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      const home = ["caseworker", "accredited_rep", "attorney"].includes(me.role) ? "/pro" : me.role === "recruiter" ? "/employer" : "/home";
      router.replace(home, { locale: me.locale as never });
    } catch (err) {
      setError(err instanceof ApiError && err.status !== 401 && err.status !== 0 ? err.message : t("bad"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell publicPage>
      <div className="mx-auto grid max-w-md gap-6">
        <h1 className="text-[1.75rem] font-bold">{t("title")}</h1>
        <form onSubmit={submit} className="panel grid gap-4 p-5" noValidate>
          <div>
            <label htmlFor="email" className="field-label">{t("email")}</label>
            <input id="email" name="email" type="email" autoComplete="username" required className="input" />
          </div>
          <div>
            <label htmlFor="password" className="field-label">{t("password")}</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
          </div>
          <ErrorNote error={error} />
          <button className="btn btn-primary" disabled={busy}>{t("submit")}</button>
        </form>
        <div className="flex flex-wrap justify-between gap-3">
          <Link href="/forgot" className="text-harbour">{ta("forgot")}</Link>
          <Link href="/register" className="text-harbour">{ta("register")}</Link>
        </div>
        <p className="text-sm text-ink-soft">{t("demoNote")}</p>
      </div>
    </AppShell>
  );
}
