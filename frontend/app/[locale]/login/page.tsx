"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AuthShell, GoogleButton, PasswordField } from "@/components/auth/AuthShell";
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
    <AuthShell title={ta("loginTitle")} intro={ta("loginIntro")} art="signin" quote={ta("quoteLogin")}>
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <div>
          <label htmlFor="email" className="field-label">{t("email")}</label>
          <input id="email" name="email" type="email" autoComplete="username" required placeholder="you@example.com" className="input" />
        </div>
        <PasswordField id="password" label={t("password")} autoComplete="current-password" required placeholder={t("password")} />
        <Link href="/forgot" className="inline-flex min-h-11 items-center justify-self-end text-[15px] text-ink-soft">{ta("forgot")}</Link>
        <ErrorNote error={error} />
        <button type="submit" className="btn auth-button" disabled={busy}>{t("submit")}</button>
      </form>
      <p className="text-center">{ta("noAccount")} <Link href="/register" className="inline-flex min-h-11 items-center ps-2 font-semibold text-ink">{ta("signUp")}</Link></p>
      <GoogleButton />
      <p className="text-center text-sm text-ink-soft">{t("demoNote")}</p>
    </AuthShell>
  );
}
