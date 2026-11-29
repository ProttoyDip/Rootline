import { existsSync } from "node:fs";
import { join } from "node:path";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HeroVideo } from "@/components/landing/HeroVideo";
import { WordsPullUp } from "@/components/landing/WordsPullUp";
import { Link } from "@/i18n/navigation";

const has = (name: string) => existsSync(join(process.cwd(), "public", "hero", name));

/** Which clips are in public/hero/ at build time. */
export const heroFiles = () => ({ webm1080: has("alone-1080.webm"), mp41080: has("alone-1080.mp4"), mp4720: has("alone-720.mp4") });

/**
 * "Far from home, not alone": a full-bleed frame, the word Rootline across the bottom, a notch of navigation.
 * Layers: poster, video, a legibility gradient, film grain, then the words. Rebuilt from the PrismaHero
 * reference's look; nothing is hotlinked. Videos are picked up from public/hero/ at build time.
 */
export async function VideoHero() {
  const t = await getTranslations("videoHero");
  const tl = await getTranslations("landing");
  const files = heroFiles();
  return (
    <section aria-labelledby="hero-h" className="video-hero h-[100svh] min-h-[640px] md:p-3">
      <div className="relative isolate h-full w-full overflow-hidden rounded-[16px] bg-[#0b2233] text-[var(--hero-ink)] md:rounded-[32px]">
        <picture>
          <source srcSet="/hero/alone-poster.avif" type="image/avif" />
          {/* the LCP image: a static file, fetched first */}
          <img src="/hero/alone-poster.webp" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <HeroVideo files={files} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(0_0_0/0.35),rgb(0_0_0/0.1)_35%,rgb(0_0_0/0.68)_72%,rgb(0_0_0/0.75))]" />
        <div aria-hidden className="grain pointer-events-none absolute inset-0" />


        <div className="absolute inset-x-0 bottom-0 z-10 grid items-end gap-x-6 gap-y-5 px-4 pb-6 sm:px-8 lg:grid-cols-12 lg:pb-8">
          <h1 id="hero-h" className="min-w-0 lg:col-span-8">
            <span dir="ltr" lang="en" className="relative inline-block">
              <span className="block font-display whitespace-nowrap text-[clamp(88px,16.5vw,300px)] leading-[0.85] tracking-[-0.07em]">
                <WordsPullUp text="Rootline" />
              </span>
              {/* the root line, in place of the reference's asterisk */}
              <span aria-hidden className="hero-stitch absolute -bottom-1 end-1 h-[3px] w-[38%]" />
            </span>
            <span className="sr-only">{t("scene")}</span>
          </h1>
          <div className="grid min-w-0 gap-5 lg:col-span-4 lg:pb-3">
            <p className="hero-lead max-w-[44ch] text-base leading-snug opacity-90 sm:text-lg xl:text-xl">
              {t("lead")}
            </p>
            <div className="hero-cta flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/home" className="group inline-flex min-h-14 items-center gap-2.5 rounded-full bg-[var(--hero-ink)] py-1.5 pe-1.5 ps-6 text-base font-semibold text-[#101820] no-underline transition-[gap,transform] hover:gap-4 active:scale-[0.97]">
                {tl("getStarted")}
                <span className="grid size-11 place-items-center rounded-full bg-[#101820] text-[var(--hero-ink)] transition-transform group-hover:scale-110">
                  <ArrowRight aria-hidden size={18} className="mirror" />
                </span>
              </Link>
              <Link href="/pro" className="draw-link inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-[var(--hero-ink)] no-underline">
                {tl("helpers")} <ArrowRight aria-hidden size={17} className="mirror" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
