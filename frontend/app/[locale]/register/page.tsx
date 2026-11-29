"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AuthShell, GoogleButton, PasswordField } from "@/components/auth/AuthShell";
import { ErrorNote } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api";

/** Family sign-up. Legal teams and employers are added by their organisation. */
export default function RegisterPage() {
  const t = useTranslations("account");
  const tl = useTranslations("login");
  const locale = useLocale();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api("/auth/register", { method: "POST", json: { name: f.get("name"), email: f.get("email"), password: f.get("password"), locale } });
      router.replace("/home");
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t("taken") : err instanceof ApiError ? err.message : t("badLink"));
    }
  }

  return (
    <AuthShell title={t("register")} intro={t("registerIntro")} art="signup" quote={t("quoteRegister")}>
      <form onSubmit={submit} className="grid gap-5">
        <div><label htmlFor="name" className="field-label">{t("name")}</label><input id="name" name="name" required minLength={2} autoComplete="name" placeholder={t("namePlaceholder")} className="input" /></div>
        <div><label htmlFor="email" className="field-label">{tl("email")}</label><input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" /></div>
        <PasswordField id="password" label={t("password")} required minLength={10} autoComplete="new-password" />
        <ErrorNote error={error} />
        <button type="submit" className="btn auth-button">{t("create")}</button>
      </form>
      <p className="text-center">{t("already")} <Link href="/login" className="inline-flex min-h-11 items-center ps-2 font-semibold text-ink">{tl("submit")}</Link></p>
      <GoogleButton />
      <p className="text-center text-sm text-ink-soft">{t("staffNote")}</p>
    </AuthShell>
  );
}
