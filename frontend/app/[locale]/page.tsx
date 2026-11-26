import { getTranslations, setRequestLocale } from "next-intl/server";
import { LocaleSwitcher } from "@/components/AppShell";
import { CrowdBand } from "@/components/landing/CrowdBand";
import { RollDoors } from "@/components/landing/RollDoors";
import { Link } from "@/i18n/navigation";

/** The public landing page: the only place in Rootline with decorative motion (DESIGN.md). */
export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const tc = await getTranslations("common");
  const steps = [t("how1"), t("how2"), t("how3"), t("how4")];

  return (
    <>
      <a className="skip" href="#main">{tc("skip")}</a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-3 px-4">
          <span className="text-[1.375rem] font-bold">Rootline</span>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <Link href="/login" className="btn btn-quiet min-h-11">{t("signIn")}</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto grid max-w-5xl gap-5 px-4 pb-6 pt-12 sm:pt-16">
          <h1 className="max-w-[22ch] text-[2.25rem] font-bold leading-[1.2] sm:text-[2.75rem]">{t("h1")}</h1>
          <p className="max-w-[60ch] text-lg text-ink-soft">{t("sub")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/home" className="btn btn-primary">{t("getStarted")}</Link>
            <Link href="/pro" className="btn btn-quiet">{t("helpers")}</Link>
          </div>
        </section>

        <CrowdBand pauseLabel={t("pause")} playLabel={t("play")} />

        {/* The same root line continues down the page as the spine of the steps. */}
        <section aria-labelledby="how-h" className="mx-auto grid max-w-5xl gap-4 px-4 py-12">
          <h2 id="how-h" className="text-[1.75rem] font-bold">{t("howTitle")}</h2>
          <ol className="relative grid list-none gap-6 border-s-2 border-harbour ps-8">
            {steps.map((s) => (
              <li key={s} className="relative text-lg">
                <span aria-hidden className="absolute -start-[41px] top-1.5 size-3.5 rounded-full border-2 border-harbour bg-harbour" />
                {s}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="who-h" className="mx-auto grid max-w-5xl gap-6 px-4 pb-16">
          <h2 id="who-h" className="text-[1.75rem] font-bold">{t("whoFor")}</h2>
          <RollDoors
            doors={[
              { id: "door-families", href: `/${locale}/home`, label: t("families"), desc: t("familiesDesc") },
              { id: "door-legal", href: `/${locale}/pro`, label: t("legal"), desc: t("legalDesc") },
              { id: "door-employers", href: `/${locale}/employer`, label: t("employers"), desc: t("employersDesc") },
            ]}
          />
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-soft">
          <span>{tc("notLawFirm")}</span>
          <Link href="/credits" className="text-harbour">{t("credits")}</Link>
        </div>
      </footer>
    </>
  );
}
