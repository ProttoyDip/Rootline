"use client";

import { FlaskConical, Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Mode = "system" | "light" | "dark";
const NEXT: Record<Mode, Mode> = { system: "light", light: "dark", dark: "system" };

function readMode(): Mode {
  const v = document.documentElement.getAttribute("data-theme");
  return v === "light" || v === "dark" ? v : "system";
}
function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

/** Cycles system → light → dark and remembers the choice on this device. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("common");
  const mode = useSyncExternalStore(subscribe, readMode, () => "system" as Mode);
  const Icon = mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;
  const label = t("themeLabel", { mode: t({ system: "themeSystem", light: "themeLight", dark: "themeDark" }[mode]) });
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const m = NEXT[mode];
        if (m === "system") document.documentElement.removeAttribute("data-theme");
        else document.documentElement.setAttribute("data-theme", m);
        try {
          if (m === "system") localStorage.removeItem("theme");
          else localStorage.setItem("theme", m);
        } catch {
          /* storage blocked: the choice lasts for this page */
        }
      }}
      className={cn("inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-chip border border-rule-strong bg-paper-raised text-ink", className)}
    >
      <Icon aria-hidden size={20} />
    </button>
  );
}

export function DemoTag({ label, className }: { label?: string; className?: string }) {
  const t = useTranslations("common");
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-chip border border-dashed border-ink-faint bg-paper-raised px-3 py-1 text-[13px] font-semibold text-ink-soft", className)}>
      <FlaskConical aria-hidden size={14} />
      {label ?? t("demoTag")}
    </span>
  );
}
