"use client";

import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { AuthShell, GoogleButton, PasswordField } from "@/components/auth/AuthShell";
import { ErrorNote } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { appPage, canOpen, homeFor } from "@/lib/access";
import { api, ApiError, type Me } from "@/lib/api";

// the three doors on the landing page, so the sign-in screen can say which one was opened
const AUDIENCE = { "/home": "families", "/pro": "legal", "/employer": "employers" } as const;
const wanted = () => appPage(new URLSearchParams(window.location.search).get("next"));

export default function LoginPage() {
  const t = useTranslations("login");
  const ta = useTranslations("account");
  const tl = useTranslations("landing");
  const next = useSyncExternalStore(() => () => {}, wanted, () => null);
  const audience = next ? AUDIENCE[next as keyof typeof AUDIENCE] : undefined;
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
      const target = wanted();
      router.replace(target && canOpen(target, me.role) ? target : homeFor(me.role), { locale: me.locale as never });
    } catch (err) {
      setError(err instanceof ApiError && err.status !== 401 && err.status !== 0 ? err.message : t("bad"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title={ta("loginTitle")} intro={audience ? `${tl(audience)}. ${tl(`${audience}Desc`)}` : ta("loginIntro")} art="signin" quote={ta("quoteLogin")}>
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
