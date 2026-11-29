"use client";

import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { usePauseMotion, useSaveData } from "@/lib/motion-pref";

type Files = { webm1080: boolean; mp41080: boolean; mp4720: boolean };

/**
 * The hero loop, decorative. It downloads and plays only after first paint, only when motion is allowed, the
 * connection is not Save-Data or 2g, and the frame is on screen. Otherwise the poster underneath is the hero.
 * The button is the site-wide Pause motion switch (WCAG 2.2.2: the loop is longer than 5 seconds).
 */
export function HeroVideo({ files, testId = "hero-video", buttonClass = "end-3 top-[5.5rem] lg:end-5 lg:top-[6.25rem]" }: { files: Files; testId?: string; buttonClass?: string }) {
  const t = useTranslations("videoHero");
  const { paused, reducedByOs, setPaused } = usePauseMotion();
  const saveData = useSaveData();
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const hasVideo = files.mp41080 || files.mp4720;

  useEffect(() => {
    const v = ref.current;
    if (!v || !hasVideo) return;
    const net = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType ?? "";
    if (paused || saveData || net.endsWith("2g")) {
      v.pause();
      return;
    }
    let near = false;
    const sync = () => {
      if (near && document.visibilityState === "visible") {
        if (!v.getAttribute("src")) {
          const small = window.matchMedia("(max-width: 767px)").matches && files.mp4720;
          v.src = small ? "/hero/alone-720.mp4"
            : files.webm1080 && v.canPlayType("video/webm") ? "/hero/alone-1080.webm"
            : files.mp41080 ? "/hero/alone-1080.mp4" : "/hero/alone-720.mp4";
        }
        v.play().catch(() => undefined); // autoplay refused: the poster stays
      } else v.pause();
    };
    const io = new IntersectionObserver(([e]) => { near = !!e?.isIntersecting; sync(); }, { threshold: 0.25 });
    // after load and an idle moment, so downloading and decoding never compete with the page becoming usable
    let timer = 0;
    const start = () => { timer = window.setTimeout(() => io.observe(v), 1200); };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", start);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      v.pause();
    };
  }, [paused, saveData, files, hasVideo]);

  if (!hasVideo) return null;
  return (
    <>
      <video ref={ref} muted playsInline loop preload="none" aria-hidden="true" tabIndex={-1} data-testid={testId}
        onPlaying={() => setPlaying(true)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${playing && !paused ? "opacity-100" : "opacity-0"}`} />
      {!reducedByOs && (
        <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}
          aria-label={paused ? t("play") : t("pause")} title={paused ? t("play") : t("pause")}
          className={`absolute ${buttonClass} z-20 grid size-11 cursor-pointer place-items-center rounded-full border border-[var(--hero-ink)] bg-[#101820]/70 text-[var(--hero-ink,#e1e0cc)]`}>
          {paused ? <Play aria-hidden size={18} /> : <Pause aria-hidden size={18} />}
        </button>
      )}
    </>
  );
}
