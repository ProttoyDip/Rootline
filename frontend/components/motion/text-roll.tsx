/**
 * TextRoll / RollLink: a link whose label rolls up, letter by letter, on hover and keyboard focus.
 *
 * Adapted for Rootline from Skiper UI "Skiper 58" (https://skiper-ui.com). The free Skiper UI
 * version requires attribution: keep this header, and keep the credit in README and on /credits.
 *
 * Changes from the original:
 * - Splits by grapheme (Intl.Segmenter), not by UTF-16 code unit, so accents and emoji stay whole.
 * - Scripts whose letters join or stack (Arabic, Bengali, Devanagari) roll word by word. Splitting
 *   them into letters breaks their shapes.
 * - Screen readers hear the label once (a visually hidden copy); the animated copies are aria-hidden.
 * - Rolls on keyboard focus as well as hover. No roll under reduced motion.
 * - Rootline: the roll is plain CSS transitions (see .roll in globals.css) instead of Motion, to keep
 *   the landing page inside its JS budget (vendor/text-roll.tsx is the Motion version). No ALL-CAPS, no glass blur.
 * - Rootline: `describedBy` ties the plain description under each door to the link.
 */

import Link from "next/link";
import { cn } from "@/lib/utils";

const STAGGER_MS = 35;
const JOINING_SCRIPT = /[؀-ۿݐ-ݿࢠ-ࣿऀ-ॿঀ-৿]/;

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/** The pieces that move independently: graphemes, or whole words for joining scripts. */
export function rollUnits(text: string): string[] {
  return JOINING_SCRIPT.test(text) ? text.split(/(\s+)/).filter(Boolean) : graphemes(text);
}

export type TextRollProps = {
  children: string;
  className?: string;
  /** Stagger outward from the middle instead of from the start. */
  center?: boolean;
  /** Turn the roll off (wire this to the site's "Pause motion" setting). */
  still?: boolean;
};

/** The rolling label. Rolls when an ancestor `.roll` element is hovered or focused. */
export function TextRoll({ children, className, center = false, still = false }: TextRollProps) {
  if (still) return <span className={cn("block", className)}>{children}</span>;
  const parts = rollUnits(children);
  const delay = (i: number) => (center ? STAGGER_MS * Math.abs(i - (parts.length - 1) / 2) : STAGGER_MS * i);
  // Units are grouped by word so a long label wraps between words, never inside one.
  let n = 0;
  const words = children.split(/(\s+)/).filter(Boolean).map((w) => rollUnits(w).map((u) => ({ u, i: n++ })));
  const row = (cls: string) =>
    words.map((word, w) => (
      <span key={w} className="inline-block whitespace-pre">
        {word.map(({ u, i }) => (
          <span key={i} className={cn("roll-unit inline-block whitespace-pre", cls)} style={{ transitionDelay: `${delay(i)}ms` }}>
            {u}
          </span>
        ))}
      </span>
    ));
  return (
    <span className={cn("relative block overflow-hidden", className)}>
      <span className="sr-only">{children}</span>
      <span aria-hidden className="block">{row("roll-out")}</span>
      <span aria-hidden className="absolute inset-0 block">{row("roll-in")}</span>
    </span>
  );
}

export type RollLinkProps = {
  href: string;
  children: string;
  className?: string;
  textClassName?: string;
  center?: boolean;
  still?: boolean;
  describedBy?: string;
};

/** A real link (keyboard, middle-click, prefetch) whose label rolls on hover and focus. */
export function RollLink({ href, children, className, textClassName, center, still, describedBy }: RollLinkProps) {
  return (
    <Link href={href} aria-describedby={describedBy} className={cn("roll", className)}>
      <TextRoll className={textClassName} center={center} still={still}>
        {children}
      </TextRoll>
    </Link>
  );
}
