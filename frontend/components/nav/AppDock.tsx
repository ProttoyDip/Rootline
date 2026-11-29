"use client";

import { Command, Eye, Inbox, LogOut, Menu, MessageCircle, ToggleLeft, ToggleRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { TooltipToolbar, type ToolbarItem } from "@/components/nav/TooltipToolbar";
import { usePathname, useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api";
import { daysUntil } from "@/lib/format";
import { CRISIS_PATHS, usePauseMotion } from "@/lib/motion-pref";

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** The signed-in family's navigation: the floating toolbar at the bottom centre. */
export function AppDock() {
  const t = useTranslations("toolbar");
  const router = useRouter();
  const pathname = usePathname();
  const { paused, reducedByOs, setPaused } = usePauseMotion();
  const [due, setDue] = useState(false);
  const icon = "h-full w-full";

  useEffect(() => {
    api<{ due_at: string | null }[]>("/deadlines")
      .then((list) => setDue(list.some((d) => { const n = d.due_at ? daysUntil(d.due_at) : null; return n !== null && n >= 0 && n <= 7; })))
      .catch(() => undefined); // offline: no badge
  }, [pathname]);

  // C or A opens Ask, Ctrl/⌘ K the menu; never while someone is typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || e.altKey || e.repeat) return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === "k") { e.preventDefault(); router.push("/more"); }
      else if (!e.metaKey && !e.ctrlKey && !e.shiftKey && (key === "a" || key === "c")) router.push("/ask");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const Toggle = paused ? ToggleRight : ToggleLeft;
  const items: ToolbarItem[] = [
    { icon: <MessageCircle className={icon} />, label: t("ask"), labelHasKeyword: ["A"], onClick: () => router.push("/ask") },
    { icon: <Inbox className={icon} />, label: due ? t("remindersDue") : t("reminders"), hasBadge: due, onClick: () => router.push("/home") },
    { icon: <Toggle className={icon} />, label: reducedByOs ? t("motionOff") : paused ? t("play") : t("pause"), pressed: paused, onClick: () => { if (!reducedByOs) setPaused(!paused); } },
    { icon: <Eye className={icon} strokeDasharray="3.5" />, label: t("privacy"), onClick: () => router.push("/privacy") },
    { icon: <LogOut className={`${icon} -rotate-90`} />, label: t("share"), onClick: () => router.push("/plan") },
    { icon: <Menu className={icon} />, label: t("menu"), labelHasKeyword: [<Command key="cmd" className="size-2.5" />, "K"], onClick: () => router.push("/more") },
  ];

  return (
    <nav aria-label={t("label")} className="no-print fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
      <TooltipToolbar items={items} still={CRISIS_PATHS.includes(pathname)} />
    </nav>
  );
}
