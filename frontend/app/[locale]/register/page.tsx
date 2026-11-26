"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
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
    <AppShell publicPage>
      <div className="mx-auto grid max-w-md gap-6">
        <h1 className="text-[1.75rem] font-bold">{t("register")}</h1>
        <form onSubmit={submit} className="panel grid gap-4 p-5">
          <div><label htmlFor="name" className="field-label">{t("name")}</label><input id="name" name="name" required minLength={2} autoComplete="name" className="input" /></div>
          <div><label htmlFor="email" className="field-label">{tl("email")}</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
          <div><label htmlFor="password" className="field-label">{t("password")}</label><input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" /></div>
          <ErrorNote error={error} />
          <button className="btn btn-primary">{t("create")}</button>
        </form>
        <Link href="/login" className="text-harbour">{t("haveAccount")}</Link>
        <p className="text-sm text-ink-soft">{t("staffNote")}</p>
      </div>
    </AppShell>
  );
}
