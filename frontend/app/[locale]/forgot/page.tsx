"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Pill } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api";

export default function ForgotPage() {
  const t = useTranslations("account");
  const tl = useTranslations("login");
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await api("/auth/forgot", { method: "POST", json: { email: new FormData(e.currentTarget).get("email") } }).catch(() => undefined);
    setSent(true); // same message either way, so accounts can't be discovered
  }

  return (
    <AuthShell title={t("forgotTitle")} intro={t("forgotIntro")} art="signin" quote={t("quoteForgot")}>
      {sent ? <p role="status" className="text-center"><Pill tone="safe">{t("sent")}</Pill></p> : (
        <form onSubmit={submit} className="grid gap-5">
          <div><label htmlFor="email" className="field-label">{tl("email")}</label><input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" /></div>
          <button type="submit" className="btn auth-button">{t("send")}</button>
        </form>
      )}
      <Link href="/login" className="inline-flex min-h-11 items-center self-center font-semibold text-ink">{tl("submit")}</Link>
    </AuthShell>
  );
}
