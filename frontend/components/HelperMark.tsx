"use client";

import { useEffect, useRef } from "react";
import type { EntityState } from "@/components/world/entity";
import { usePauseMotion } from "@/lib/motion-pref";

/** Where the eyes look for each state, in screen directions (-1..1; +y is down). null = follow the pointer. */
const GAZE: Partial<Record<EntityState, { x: number; y: number }>> = {
  typing: { x: 0, y: 0.75 },      // down at the text box
  thinking: { x: 0.5, y: -0.55 }, // up and to the side
  medical: { x: 0, y: 0 },        // looking at the person while it steps back
  error: { x: 0, y: 0.35 },
  emergency: { x: 0, y: 0 },
};

/**
 * The helper's face: a calm harbour circle with two eyes that turn toward the pointer and blink. Not a robot:
 * no glow, no sparkles. Still with reduced motion or Pause motion. Decorative: the page has the words.
 */
export function HelperMark({ state, size = 56 }: { state: EntityState; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { paused } = usePauseMotion();
  const still = paused || state === "emergency";

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const look = (x: number, y: number) => {
      el.style.setProperty("--ex", `${x}px`);
      el.style.setProperty("--ey", `${y}px`);
    };
    const gaze = GAZE[state];
    look(still ? 0 : (gaze?.x ?? 0) * size * 0.1, still ? 0 : (gaze?.y ?? 0) * size * 0.1);
    if (still || gaze) return;
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 240) * size * 0.1; // the eyes travel at most a tenth of the face
      look((dx / dist) * reach, (dy / dist) * reach);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [state, still, size]);

  return (
    <span ref={ref} aria-hidden className={`helper-face relative inline-block shrink-0 rounded-full bg-neel ${state === "emergency" ? "still" : ""}`} style={{ width: size, height: size }}>
      <span className="helper-eyes absolute inset-0">
        <span className="helper-eye" style={{ left: "31%" }} />
        <span className="helper-eye" style={{ left: "56%" }} />
      </span>
    </span>
  );
}
