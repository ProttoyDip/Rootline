"use client";

import { Pause, Play } from "lucide-react";
import dynamic from "next/dynamic";
import { usePauseMotion, useSaveData } from "@/lib/motion-pref";

const STILL = "/images/peeps/crowd-still.webp";

function Still() {
  // Decorative: the people carry no information. Same box as the canvas, so nothing shifts.
  // eslint-disable-next-line @next/next/no-img-element -- a fixed decorative still; next/image adds JS for no gain
  return <img src={STILL} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-bottom" />;
}

// gsap and the sprite load only on "/", after the text has painted; the h1 stays the LCP element.
const CrowdCanvas = dynamic(() => import("@/components/motion/crowd-canvas").then((m) => m.CrowdCanvas), {
  ssr: false,
  loading: Still,
});

/** The crowd band: everyday people walking on the root line. Below the hero text, never behind it. */
export function CrowdBand({ pauseLabel, playLabel }: { pauseLabel: string; playLabel: string }) {
  const { paused, reducedByOs, setPaused } = usePauseMotion();
  const saveData = useSaveData();
  return (
    // Light in both themes: inverted line art read as a muddy photo negative in dark mode (docs/design/review).
    <div className="crowd-band relative w-full overflow-hidden" style={{ height: "clamp(160px, 30vh, 300px)", background: "var(--crowd-ground)" }} data-testid="crowd-band">
      {saveData ? (
        <Still />
      ) : (
        <CrowdCanvas src="/images/peeps/all-peeps.webp" rows={15} cols={7} density={0.6} paused={paused}
          className="absolute inset-0 block h-full w-full" />
      )}
      {/* The root line: the ground everyone walks on. */}
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2 w-full" viewBox="0 0 100 4" preserveAspectRatio="none">
        <path d="M0 2.4 C 14 1.2, 26 3.2, 40 2.2 S 68 1.1, 82 2.5 S 94 2, 100 2.2" vectorEffect="non-scaling-stroke" fill="none"
          stroke="var(--crowd-line)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      {!saveData && !reducedByOs && (
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-pressed={paused}
          aria-label={paused ? playLabel : pauseLabel}
          className="absolute bottom-3 end-3 grid size-11 place-items-center rounded-full border border-ink-faint bg-paper-raised text-ink"
        >
          {paused ? <Play className="icon" aria-hidden /> : <Pause className="icon" aria-hidden />}
        </button>
      )}
    </div>
  );
}
