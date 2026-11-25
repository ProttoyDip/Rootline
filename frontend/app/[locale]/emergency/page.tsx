"use client";

import { Shield } from "lucide-react";
import { useTranslations } from "next-intl";
import { AppShell } from "@/components/AppShell";
import { EmergencyButton } from "@/components/EmergencyButton";
import { Link } from "@/i18n/navigation";

/** A large emergency button on its own page. The confirmation opens in place and works offline. */
export default function EmergencyPage() {
  const t = useTranslations("sos");
  return (
    <AppShell publicPage>
      <div className="grid justify-items-center gap-6 py-10">
        <h1 className="sr-only">{t("button")}</h1>
        <EmergencyButton size={120} />
        <Link className="btn btn-quiet" href="/encounter"><Shield className="icon" aria-hidden="true" />{t("openRights")}</Link>
      </div>
    </AppShell>
  );
}
