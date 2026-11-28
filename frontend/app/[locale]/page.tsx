import { getTranslations, setRequestLocale } from "next-intl/server";
import { LocaleSwitcher } from "@/components/AppShell";
import { DemoTag, ThemeToggle } from "@/components/Chrome";
import { Breeze, HeadBreeze } from "@/components/landing/Breeze";
import { CallDemo } from "@/components/landing/CallDemo";
import { CountUp } from "@/components/landing/CountUp";
import { CrowdBand } from "@/components/landing/CrowdBand";
import { DriftLine } from "@/components/landing/DriftLine";
import { HowStory } from "@/components/landing/HowStory";
import { NoticeDemo } from "@/components/landing/NoticeDemo";
import { RedFlagMarquee } from "@/components/landing/RedFlagMarquee";
import { RollDoors } from "@/components/landing/RollDoors";
import { MotionToggle } from "@/components/MotionToggle";
import { Link } from "@/i18n/navigation";
import { stickyBar } from "@/lib/layout";
import { reveal } from "@/lib/reveal";

const WRAP = "mx-auto max-w-[1200px] px-5 sm:px-8";
const H2 = "font-display text-[clamp(34px,4.2vw,54px)] leading-[1.06]";

/** The public landing page. The server renders every finished state; motion is added on top. */
export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const tc = await getTranslations("common");
  const call = await getTranslations("call");

  // Figures and links come from PLAN.md's evidence table (E1, E2, E4).
  const n = (value: number, percent = false) => function Figure() {
    return <b className="font-display text-neel"><CountUp value={value} locale={locale} percent={percent} /></b>;
  };
  const from = n(63, true), to = n(32, true), orders = n(50000), cut = n(26, true);
  const evidence = [
    { key: "e1", source: "TRAC", href: "https://tracreports.org/reports/781/", text: t.rich("e1", { from: () => from(), to: () => to() }) },
    { key: "e2", source: "NPR", href: "https://npr.org/2025/12/22/nx-s1-5583971/trump-ice-immigration-arrests-deportation-no-shows", text: t.rich("e2", { n: () => orders() }) },
    { key: "e4", source: "J-PAL", href: "https://www.povertyactionlab.org/evaluation/text-message-reminders-decreased-failure-appear-court-new-york-city", text: t.rich("e4", { n: () => cut() }) },
  ];

  return (
    <div className="landing landing-light">
      <a className="skip" href="#main">{tc("skip")}</a>
      <header className={stickyBar}>
        <div className={`${WRAP} flex min-h-16 flex-wrap items-center justify-between gap-2 py-1`}>
          <span className="font-display text-[1.5rem]">Rootline</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LocaleSwitcher />
            <Link href="/login" className="btn btn-quiet min-h-11">{t("signIn")}</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative isolate">
          <HeadBreeze />
          <div className={`${WRAP} grid items-center gap-10 py-[var(--section-y-tight)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]`}>
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(40px,4.8vw,68px)] leading-[1.08]">
                <DriftLine dx={6} dy={3}>{t("h1a")}</DriftLine>{" "}
                <DriftLine dx={12} dy={5}>{t("h1b")}</DriftLine>
              </h1>
              <p className="mt-5 max-w-[56ch] text-xl text-ink-soft">{t("sub")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/home" className="btn btn-primary">{t("getStarted")}</Link>
                <Link href="/pro" className="btn btn-quiet min-h-14">{t("helpers")}</Link>
              </div>
            </div>
            <NoticeDemo />
          </div>
        </section>

        {/* From the system to the people */}
        <CrowdBand pauseLabel={t("pause")} playLabel={t("play")} />

        <section aria-labelledby="why-h" className="relative isolate py-[var(--section-y)]">
          <Breeze tone="dawn" />
          <div className="mx-auto grid max-w-[760px] gap-8 px-5 sm:px-8">
            <h2 id="why-h" className={H2}>{t("evidenceTitle")}</h2>
            {evidence.map((e, i) => (
              <p key={e.key} className="text-[clamp(22px,2.4vw,30px)] leading-snug" {...reveal(i * 80)}>
                {e.text}{" "}
                <a href={e.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center align-middle text-base font-semibold text-neel">{e.source}</a>
              </p>
            ))}
          </div>
        </section>

        <section aria-labelledby="how-h" className="relative isolate border-t border-rule py-[var(--section-y)]">
          <Breeze />
          <div className={WRAP}>
            <h2 id="how-h" className={H2}>{t("howTitle")}</h2>
            <HowStory locale={locale} />
          </div>
        </section>

        <RedFlagMarquee />

        <section aria-labelledby="call-h" className="dyed-band relative isolate py-[var(--section-y)]">
          <Breeze tone="dye" />
          <div className={`${WRAP} grid items-start gap-10 lg:grid-cols-2`}>
            <div className="grid min-w-0 gap-4">
              <h2 id="call-h" className={H2}>{call("title")}</h2>
              <DemoTag label={call("planned")} />
            </div>
            <div className="min-w-0" {...reveal(80)}><CallDemo /></div>
          </div>
        </section>

        <section aria-labelledby="who-h" className="relative isolate py-[var(--section-y)]">
          <Breeze tone="dawn" />
          <div className={`${WRAP} grid gap-8`}>
            <h2 id="who-h" className={H2}>{t("whoFor")}</h2>
            <RollDoors
              doors={[
                { id: "door-families", href: `/${locale}/home`, label: t("families"), desc: t("familiesDesc") },
                { id: "door-legal", href: `/${locale}/pro`, label: t("legal"), desc: t("legalDesc") },
                { id: "door-employers", href: `/${locale}/employer`, label: t("employers"), desc: t("employersDesc") },
              ]}
            />
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-3 py-6 text-base text-ink-soft`}>
          <span>{tc("notLawFirm")}</span>
          <div className="flex flex-wrap items-center gap-3">
            <MotionToggle />
            <ThemeToggle />
            <Link href="/credits" className="inline-flex min-h-11 items-center text-neel">{t("credits")}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
