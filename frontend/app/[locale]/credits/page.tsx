import { getTranslations, setRequestLocale } from "next-intl/server";
import { HeadBreeze } from "@/components/landing/Breeze";
import { Link } from "@/i18n/navigation";

/** Credits (required): Skiper UI asks for attribution on its free components. */
export default async function CreditsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  return (
    <main id="main" className="relative isolate mx-auto grid max-w-[760px] gap-6 px-5 py-12">
      <HeadBreeze />
      <Link href="/" className="text-[1.375rem] font-bold text-ink no-underline">Rootline</Link>
      <h1 className="text-[1.75rem] font-bold">{t("creditsTitle")}</h1>
      <p className="text-ink-soft">{t("creditsIntro")}</p>
      <ul className="grid gap-4">
        <li className="panel grid gap-1 p-4">
          <span>{t("creditSkiper")}</span>
          <a className="text-neel" href="https://skiper-ui.com" target="_blank" rel="noreferrer">skiper-ui.com</a>
        </li>
        <li className="panel grid gap-1 p-4">
          <span>{t("creditCodepen")}</span>
          <a className="break-all text-neel" href="https://codepen.io/zadvorsky/pen/xxwbBQV" target="_blank" rel="noreferrer">codepen.io/zadvorsky/pen/xxwbBQV</a>
        </li>
        <li className="panel grid gap-1 p-4">
          <span>{t("creditPeeps")}</span>
          <a className="text-neel" href="https://www.openpeeps.com" target="_blank" rel="noreferrer">openpeeps.com</a>
        </li>
        <li className="panel grid gap-1 p-4">
          <span lang="en">Toolbar adapted from Skiper UI (skiper-ui.com), Skiper 43</span>
          <a className="text-neel" href="https://skiper-ui.com/v1/preview/skiper43" target="_blank" rel="noreferrer">skiper-ui.com/v1/preview/skiper43</a>
        </li>
      </ul>
    </main>
  );
}
