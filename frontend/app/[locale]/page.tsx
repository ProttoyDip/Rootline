import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoTag, ThemeToggle } from "@/components/Chrome";
import { Breeze, HeadBreeze } from "@/components/landing/Breeze";
import { CallDemo } from "@/components/landing/CallDemo";
import { CountUp } from "@/components/landing/CountUp";
import { CrowdBand } from "@/components/landing/CrowdBand";
import { DriftLine } from "@/components/landing/DriftLine";
import { HeroVideo } from "@/components/landing/HeroVideo";
import { HowStory } from "@/components/landing/HowStory";
import { LandingNav } from "@/components/landing/LandingNav";
import { NoticeDemo } from "@/components/landing/NoticeDemo";
import { RedFlagMarquee } from "@/components/landing/RedFlagMarquee";
import { RollDoors } from "@/components/landing/RollDoors";
import { ScrollExpand } from "@/components/landing/ScrollExpand";
import { heroFiles, VideoHero } from "@/components/landing/VideoHero";
import { MotionToggle } from "@/components/MotionToggle";
import { Link } from "@/i18n/navigation";
import { locales } from "@/i18n/routing";
import { reveal } from "@/lib/reveal";

const WRAP = "mx-auto max-w-[1200px] px-5 sm:px-8";
const LANGUAGE_NAMES = { en: "English", es: "Español", bn: "বাংলা", ht: "Kreyòl", ar: "العربية" } as const;
const H2 = "font-display text-[clamp(34px,4.2vw,54px)] leading-[1.06]";

/** The public landing page. The server renders every finished state; motion is added on top. */
export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const tc = await getTranslations("common");
  const call = await getTranslations("call");
  const ex = await getTranslations("expand");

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
      <LandingNav />

      <main id="main">
        <VideoHero />

        {/* "And here are all the people around you" */}
        <CrowdBand pauseLabel={t("pause")} playLabel={t("play")} />

        <ScrollExpand first={ex("first")} second={ex("second")}>
          <picture>
            <source srcSet="/hero/alone-poster.avif" type="image/avif" />
            {/* the same still as the hero, until the clip plays */}
            <img src="/hero/alone-poster.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          </picture>
          <HeroVideo files={heroFiles()} testId="expand-video" buttonClass="end-3 top-3" />
        </ScrollExpand>

        <section aria-labelledby="promise-h" className="relative isolate">
          <HeadBreeze />
          <div className={`${WRAP} grid items-center gap-10 py-[var(--section-y)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]`}>
            <div className="min-w-0">
              <h2 id="promise-h" className="font-display text-[clamp(34px,4.2vw,54px)] leading-[1.08]">
                <DriftLine dx={6} dy={3}>{t("h1a")}</DriftLine>{" "}
                <DriftLine dx={12} dy={5}>{t("h1b")}</DriftLine>
              </h2>
              <p className="mt-5 max-w-[56ch] text-xl text-ink-soft">{t("sub")}</p>
            </div>
            <NoticeDemo />
          </div>
        </section>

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

        <section id="how" aria-labelledby="how-h" className="relative isolate py-[var(--section-y)]">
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
        <nav id="languages" aria-label={t("languages")} className={`${WRAP} pt-6`}>
          <ul className="flex flex-wrap gap-x-5">
            {locales.map((l) => (
              <li key={l}>
                <Link href="/" locale={l} lang={l} aria-current={l === locale ? "page" : undefined} style={{ fontFamily: "system-ui, sans-serif" }} className="inline-flex min-h-11 items-center text-neel">{LANGUAGE_NAMES[l]}</Link>
              </li>
            ))}
          </ul>
        </nav>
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
