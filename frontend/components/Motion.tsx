"use client";

import { domAnimation, LazyMotion, MotionConfig, type Transition } from "motion/react";
import type { ReactNode } from "react";
import { usePauseMotion } from "@/lib/motion-pref";

/** One spring for the whole product: quick to settle, no wobble. */
export const SPRING: Transition = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 };
/** Slower spring for large travel. */
export const SPRING_TRAVEL: Transition = { type: "spring", stiffness: 260, damping: 32, mass: 1 };

/** Honours prefers-reduced-motion and "Pause motion" everywhere. Components use `m.*` (small bundle). */
export function MotionProvider({ children }: { children: ReactNode }) {
  const { paused } = usePauseMotion();
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion={paused ? "always" : "user"} transition={SPRING}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
