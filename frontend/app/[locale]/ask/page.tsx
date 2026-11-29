"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ChatPanel } from "@/components/chat/Chat";
import { HelperMark } from "@/components/HelperMark";
import type { EntityState } from "@/components/world/entity";
import { HelperWorld } from "@/components/world/World";
import { PageHeader } from "@/components/ui";

/** The same help chat as the face button, as a full page (older "Ask your representative" links land here). */
export default function AskPage() {
  const t = useTranslations("ask");
  const tc = useTranslations("chat");
  const [state, setState] = useState<EntityState>("idle");
  return (
    <AppShell>
      <div className="flex items-start gap-4">
        <HelperMark state={state} />
        <PageHeader title={t("title")} intro={tc("intro")} />
      </div>
      {/* The words sit on an opaque card; the light shows only around it. */}
      <div className="relative rounded-[20px] p-3 sm:p-6">
        <HelperWorld state={state} />
        <div className="relative">
          <ChatPanel onState={setState} />
        </div>
      </div>
    </AppShell>
  );
}
