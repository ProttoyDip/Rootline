"use client";

import { BookOpen, Calendar, Clock, FileText, MapPin, Route } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AppShell, useMe } from "@/components/AppShell";
import { EmergencyButton } from "@/components/EmergencyButton";
import { RootLine, WhoLine } from "@/components/RootLine";
import { EmptyState, Loading, Pill, RuleSource, Section } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { api, type Deadline, type Doc } from "@/lib/api";
import { daysUntil, fmtDate } from "@/lib/format";

export default function HomePage() {
  return (
    <AppShell>
      <Home />
    </AppShell>
  );
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

function Home() {
  const { me } = useMe();
  const router = useRouter();
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const ts = useTranslations("scan");
  const locale = useLocale();
  const [deadlines, setDeadlines] = useState<Deadline[] | null>(null);
  const [docs, setDocs] = useState<Doc[] | null>(null);

  useEffect(() => {
    if (!me) return;
    if (["caseworker", "accredited_rep", "attorney"].includes(me.role)) return router.replace("/pro");
    if (me.role === "recruiter") return router.replace("/employer");
    if (me.role !== "immigrant") return;
    void api<Deadline[]>("/deadlines").then(setDeadlines);
    void api<Doc[]>("/documents").then(setDocs);
  }, [me, router]);

  if (!me || me.role !== "immigrant" || !deadlines || !docs) return <Loading />;

  const upcoming = deadlines.filter((d) => d.due_at && (daysUntil(d.due_at) ?? -1) >= 0);
  const next = upcoming[0];
  const days = next ? daysUntil(next.due_at) : null;
  const past = deadlines.filter((d) => d.due_at && (daysUntil(d.due_at) ?? 0) < 0);
  const timeline = [...past.map((d) => ({ d, done: true })), ...upcoming.map((d) => ({ d, done: false }))];

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="font-display text-[clamp(32px,6vw,44px)] leading-[1.08]">{t("hello", { name: me.name.split(" ")[0] })}</p>
        <span aria-hidden className="title-stitch" />
      </div>

      {next ? (
        <article aria-labelledby="next-title" className={`panel next-card relative grid gap-3 p-5 sm:p-6 ${days !== null && days <= 7 ? "next-soon" : ""}`}>
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-soft">
            <Calendar className="icon-sm" aria-hidden="true" />
            {t("nextUp")}
            {days === 0 && <Pill tone="today">{tc("today")}</Pill>}
            {next.status === "needs_check" && <Pill tone="caution">{tc("needsCheck")}</Pill>}
          </div>
          <h2 id="next-title" className="text-[1.375rem] font-bold leading-snug">{next.title}</h2>
          <p className="text-[1.75rem] font-bold leading-tight text-neel">{tc("inDays", { count: days ?? 0 })}</p>
          <div className="grid gap-1.5">
            <p className="flex items-start gap-2"><Clock className="icon-sm mt-1 text-ink-soft" aria-hidden="true" /><span className="num">{fmtDate(locale, next.due_at, true)}</span></p>
            {next.place && <p className="flex items-start gap-2"><MapPin className="icon-sm mt-1 text-ink-soft" aria-hidden="true" />{next.place}</p>}
          </div>
          {next.reminders[0] && <p className="text-sm text-ink-soft">{next.reminders[0].consequence}</p>}
          <Link className="btn btn-primary w-full" href={next.source_document_id ? `/documents/${next.source_document_id}#plan` : "/documents"}>
            <Route className="icon" aria-hidden="true" />{t("planTrip")}
          </Link>
          <RuleSource rule={next.rule} />
        </article>
      ) : (
        <EmptyState text={t("nothingNext")} action={<Link className="btn btn-primary" href="/scan">{ts("title")}</Link>} />
      )}

      {timeline.length > 0 && (
        <Section title={t("timeline")} id="timeline-h">
          <div className="panel p-4">
            <RootLine
              label={t("timeline")}
              items={timeline.map(({ d, done }) => ({
                key: d.id,
                done,
                content: (
                  <>
                    <span className="font-semibold">{d.title}</span>
                    <span className="num text-sm text-ink-soft">{fmtDate(locale, d.due_at)}</span>
                    {!done && d.status === "confirmed" && <span><Pill tone="safe">{tc("confirmed")}</Pill></span>}
                    {!done && d.status === "needs_check" && <span><Pill tone="caution">{tc("needsCheck")}</Pill></span>}
                  </>
                ),
              }))}
            />
          </div>
        </Section>
      )}

      <Section title={t("whoWithMe")} id="who-h">
        <div className="panel p-4">
          <WhoLine people={[
            { initials: initials(me.name), name: me.name.split(" ")[0], role: t("you") },
            { initials: "FH", name: "Farida", role: "Trusted contact" },
            { initials: "GO", name: "Grace Okafor", role: "Attorney" },
          ]} />
        </div>
      </Section>

      <Section title={t("myDocs")} id="docs-h">
        {docs.length === 0 ? <EmptyState text={t("noDocs")} /> : (
          <ul className="grid gap-2">
            {docs.slice(0, 4).map((d) => {
              const toCheck = d.fields.filter((f) => f.needs_check && f.value).length;
              return (
                <li key={d.id}>
                  <Link href={`/documents/${d.id}`} className="panel flex min-h-16 items-center gap-3 rounded-[10px] p-3 text-ink no-underline">
                    <span className="grid h-12 w-10 flex-none place-items-center rounded-md border border-rule bg-paper text-ink-soft"><FileText className="icon" aria-hidden="true" /></span>
                    <span className="grid min-w-0 flex-1">
                      <span className="font-semibold">{ts(`kinds.${d.kind}` as never)}</span>
                      <span className="text-sm text-ink-soft">{toCheck ? t("fieldsToCheck", { count: toCheck }) : t("scanned", { date: fmtDate(locale, d.created_at) })}</span>
                    </span>
                    {toCheck ? <Pill tone="caution">{tc("needsCheck")}</Pill> : <Pill tone="safe">{tc("confirmed")}</Pill>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <p className="flex items-center gap-2 text-sm text-ink-soft"><BookOpen className="icon-sm" aria-hidden="true" />{tc("notLawFirm")}</p>

      <div className="no-print fixed bottom-[76px] end-4 z-50">
        <EmergencyButton />
      </div>
    </div>
  );
}
