"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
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
    <AppShell publicPage>
      <div className="mx-auto grid max-w-md gap-6">
        <h1 className="text-[1.75rem] font-bold">{t("forgotTitle")}</h1>
        <p className="text-ink-soft">{t("forgotIntro")}</p>
        {sent ? <p role="status"><Pill tone="safe">{t("sent")}</Pill></p> : (
          <form onSubmit={submit} className="panel grid gap-4 p-5">
            <div><label htmlFor="email" className="field-label">{tl("email")}</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
            <button className="btn btn-primary">{t("send")}</button>
          </form>
        )}
        <Link href="/login" className="text-harbour">{tl("submit")}</Link>
      </div>
    </AppShell>
  );
}
