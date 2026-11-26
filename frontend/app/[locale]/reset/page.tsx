"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorNote, Pill } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api";

export default function ResetPage() {
  return <AppShell publicPage><Suspense><Reset /></Suspense></AppShell>;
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
    <div className="mx-auto grid max-w-md gap-6">
      <h1 className="text-[1.75rem] font-bold">{t("resetTitle")}</h1>
      {done ? <p role="status"><Pill tone="safe">{t("done")}</Pill></p> : (
        <form onSubmit={submit} className="panel grid gap-4 p-5">
          <div><label htmlFor="password" className="field-label">{t("newPassword")}</label><input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" /></div>
          <ErrorNote error={error} />
          <button className="btn btn-primary">{t("save")}</button>
        </form>
      )}
      <Link href="/login" className="text-harbour">{tl("submit")}</Link>
    </div>
  );
}
