import { ClothWorld } from "@/components/world/World";
import { BREEZE_CONFIG, BREEZE_DARK_CONFIG, CLOTH_CONFIG, DAWN_CONFIG, DAWN_DARK_CONFIG } from "@/components/world/entity";

const TONES = {
  harbour: [BREEZE_CONFIG, BREEZE_DARK_CONFIG],
  dawn: [DAWN_CONFIG, DAWN_DARK_CONFIG],
  dye: [CLOTH_CONFIG, undefined], // the dark band: one colour in both themes
} as const;

/** A slow light behind a whole section (the section needs `relative isolate`). Landing-like pages only. */
export function Breeze({ tone = "harbour" }: { tone?: keyof typeof TONES }) {
  const [config, dark] = TONES[tone];
  // light tones fade in and out, so neighbouring sections blend instead of meeting at a hard edge
  const blend = tone === "dye" ? "" : " [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]";
  return <ClothWorld config={config} darkConfig={dark} className={`-z-10${blend}`} />;
}

/** The light behind a page's head only, fading before the reading column. Parent: `relative isolate`. */
export function HeadBreeze({ tone = "harbour" }: { tone?: keyof typeof TONES }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] [mask-image:linear-gradient(to_bottom,black_45%,transparent)]">
      <Breeze tone={tone} />
    </div>
  );
}
