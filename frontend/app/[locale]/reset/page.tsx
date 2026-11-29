"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell, PasswordField } from "@/components/auth/AuthShell";
import { ErrorNote, Pill } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api";

export default function ResetPage() {
  return <Suspense><Reset /></Suspense>;
}

function Reset() {
  const t = useTranslations("account");
  const tl = useTranslations("login");
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      await api("/auth/reset", { method: "POST", json: { token, password: new FormData(e.currentTarget).get("password") } });
      setDone(true);
    } catch {
      setError(t("badLink"));
    }
  }

  return (
    <AuthShell title={t("resetTitle")} art="signup" quote={t("quoteForgot")}>
      {done ? <p role="status" className="text-center"><Pill tone="safe">{t("done")}</Pill></p> : (
        <form onSubmit={submit} className="grid gap-5">
          <PasswordField id="password" label={t("newPassword")} required minLength={10} autoComplete="new-password" />
          <ErrorNote error={error} />
          <button type="submit" className="btn auth-button">{t("save")}</button>
        </form>
      )}
      <Link href="/login" className="inline-flex min-h-11 items-center self-center font-semibold text-ink">{tl("submit")}</Link>
    </AuthShell>
  );
}
