"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { LocaleSwitcher } from "@/components/AppShell";
import { ThemeToggle } from "@/components/Chrome";
import { Link } from "@/i18n/navigation";

/**
 * The landing bar: a floating ink capsule that stays with the reader. One look over the dark hero and the light
 * page, so it needs no scroll listener. On small screens the links move into a native popover (works without JS).
 */
export function LandingNav() {
  const t = useTranslations("videoHero");
  const tl = useTranslations("landing");
  // past the hero the bar gets a solid backing, so page text never shows above or through it
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const hero = document.querySelector(".video-hero");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setSolid(!e?.isIntersecting), { rootMargin: "-96px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, []);
  const links = [
    { label: t("navFamilies"), href: "/home" },
    { label: t("navLegal"), href: "/pro" },
    { label: t("navEmployers"), href: "/employer" },
    { label: t("navHow"), href: "#how" },
  ];
  const item = (l: { label: string; href: string }, className: string) =>
    l.href.startsWith("#")
      ? <a href={l.href} className={className}>{l.label}</a>
      : <Link href={l.href} className={className}>{l.label}</Link>;

  return (
    <header className="landing-nav no-print" data-solid={solid ? "" : undefined}>
      <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 rounded-full border border-white/15 bg-[#101820] py-2 pe-2 ps-5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.65),inset_0_1px_0_rgb(255_255_255/0.08)]">
        <Link href="/" className="flex min-h-11 flex-col justify-center no-underline">
          <span dir="ltr" className="font-display text-[1.35rem] leading-none">Rootline</span>
          <span aria-hidden className="hero-stitch-mini mt-1 h-[2px] w-full" />
        </Link>

        <nav aria-label={t("navLabel")} className="hidden flex-1 justify-center lg:flex">
          <ul className="flex items-center gap-1">
            {links.map((l) => <li key={l.href}>{item(l, "landing-link")}</li>)}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-1.5 lg:ms-0">
          <div className="hidden sm:block"><LocaleSwitcher /></div>
          <div className="hidden sm:block"><ThemeToggle /></div>
          <Link href="/login" className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--hero-ink)] pe-4 ps-5 text-[15px] font-semibold text-[#101820] no-underline">
            {tl("signIn")}
            <ArrowRight aria-hidden size={16} className="mirror transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </Link>
          <button type="button" popoverTarget="landing-menu" aria-label={t("menu")} className="landing-icon landing-menu-btn">
            <Menu aria-hidden size={20} />
          </button>
        </div>
      </div>

      <div id="landing-menu" popover="auto" className="landing-menu">
        <div className="flex items-center justify-between gap-3">
          <LocaleSwitcher />
          <ThemeToggle />
          <button type="button" popoverTarget="landing-menu" popoverTargetAction="hide" aria-label={t("closeMenu")} className="landing-icon ms-auto">
            <X aria-hidden size={20} />
          </button>
        </div>
        <nav aria-label={t("navLabel")}>
          <ul className="mt-3 grid" onClick={() => document.getElementById("landing-menu")?.hidePopover()}>
            {links.map((l) => <li key={l.href}>{item(l, "landing-link w-full !text-lg")}</li>)}
          </ul>
        </nav>
      </div>
    </header>
  );
}
