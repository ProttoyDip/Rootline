"use client";

import { AlertTriangle, BookOpen, Check, Clock, Eye, Inbox, Sun } from "lucide-react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { RuleRef } from "@/lib/api";

export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 grid gap-2">
      <h1 className="text-[1.75rem] font-bold leading-tight">{title}</h1>
      {intro && <p className="max-w-[68ch] text-ink-soft">{intro}</p>}
      {children}
    </header>
  );
}

type Tone = "safe" | "caution" | "danger" | "today" | "neutral";
const ICONS: Record<Tone, typeof Check> = { safe: Check, caution: Eye, danger: AlertTriangle, today: Sun, neutral: Clock };

/** Colour never carries meaning alone: every status has an icon and a word. */
export function Pill({ tone, children, icon }: { tone: Tone; children: ReactNode; icon?: typeof Check }) {
  const Icon = icon ?? ICONS[tone];
  return (
    <span className={`pill pill-${tone}`}>
      <Icon className="icon-sm" aria-hidden="true" />
      {children}
    </span>
  );
}

export function RuleSource({ rule }: { rule?: RuleRef | null }) {
  const t = useTranslations("common");
  if (!rule) return null;
  return (
    <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-harbour" href={rule.source_url} target="_blank" rel="noreferrer">
      <BookOpen className="icon-sm" aria-hidden="true" />
      {rule.stale ? t("checkOfficial") : t("ruleSource")}
    </a>
  );
}

export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="panel grid justify-items-start gap-3 p-5">
      <Inbox className="icon text-ink-soft" aria-hidden="true" />
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Loading() {
  const t = useTranslations("common");
  return (
    <div className="grid gap-3" role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-[16px] bg-line/60 motion-reduce:animate-none" />)}
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: string | null; onRetry?: () => void }) {
  const t = useTranslations("common");
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[10px] border border-caution bg-caution-tint p-3">
      <AlertTriangle className="icon text-caution" aria-hidden="true" />
      <span className="flex-1">{error}</span>
      {onRetry && <button className="btn btn-quiet min-h-11" onClick={onRetry}>{t("retry")}</button>}
    </div>
  );
}

export function AskRep() {
  const t = useTranslations("common");
  return (
    <div className="grid gap-2 text-sm text-ink-soft">
      <p className="flex items-start gap-2">
        <BookOpen className="icon-sm mt-1" aria-hidden="true" />
        <span>{t("askRepNote")}</span>
      </p>
      <Link href="/ask" className="btn btn-quiet w-fit">{t("askRep")}</Link>
    </div>
  );
}

export function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <m.section className="grid gap-3" aria-labelledby={id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut", delay: 0.05 }}>
      <h2 id={id} className="text-lg font-bold">{title}</h2>
      {children}
    </m.section>
  );
}
