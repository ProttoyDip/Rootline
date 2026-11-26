"use client";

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
 * - Rolls on keyboard focus as well as hover (RollLink). No roll under reduced motion.
 * - Uses `motion/react` (Motion 12), not `framer-motion`. No ALL-CAPS, no glass blur.
 */

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const STAGGER = 0.035;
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
  /** Stagger outward from the middle instead of left to right. */
  center?: boolean;
  /** Turn the roll off (wire this to the site's "Pause motion" setting). */
  still?: boolean;
};

/**
 * The rolling label. It animates when an ancestor motion element switches between the
 * "initial" and "hovered" variants (see RollLink).
 */
export function TextRoll({ children, className, center = false, still = false }: TextRollProps) {
  const reduce = useReducedMotion();
  if (reduce || still) return <span className={cn("block", className)}>{children}</span>;

  const parts = rollUnits(children);
  const delay = (i: number) =>
    center ? STAGGER * Math.abs(i - (parts.length - 1) / 2) : STAGGER * i;
  const row = (from: string | number, to: string | number) =>
    parts.map((part, i) => (
      <motion.span
        key={i}
        className="inline-block whitespace-pre"
        variants={{ initial: { y: from }, hovered: { y: to } }}
        transition={{ ease: "easeInOut", delay: delay(i) }}
      >
        {part}
      </motion.span>
    ));

  return (
    <span className={cn("relative block overflow-hidden", className)}>
      <span className="sr-only">{children}</span>
      <span aria-hidden className="block">
        {row(0, "-100%")}
      </span>
      <span aria-hidden className="absolute inset-0 block">
        {row("100%", 0)}
      </span>
    </span>
  );
}

const MotionLink = motion.create(Link);

export type RollLinkProps = {
  href: string;
  children: string;
  className?: string;
  textClassName?: string;
  center?: boolean;
  still?: boolean;
};

/** A real link (keyboard, middle-click, prefetch) whose label rolls on hover and focus. */
export function RollLink({ href, children, className, textClassName, center, still }: RollLinkProps) {
  return (
    <MotionLink
      href={href}
      initial="initial"
      animate="initial"
      whileHover="hovered"
      whileFocus="hovered"
      className={className}
    >
      <TextRoll className={textClassName} center={center} still={still}>
        {children}
      </TextRoll>
    </MotionLink>
  );
}
