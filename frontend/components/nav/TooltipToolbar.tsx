"use client";

/**
 * Floating icon toolbar with a sliding tooltip. Adapted from Skiper UI "Skiper 43 / Vercel Tooltip"
 * (https://skiper-ui.com). The free version requires attribution: keep this header and the credit in README
 * and on /credits. Sizes, classes and springs are the original's.
 */

import { m, useMotionTemplate, useReducedMotion, useSpring } from "motion/react";
import { Inter } from "next/font/google";
import { useRef, type HTMLAttributes, type ReactNode } from "react";
import { usePauseMotion } from "@/lib/motion-pref";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });

export type ToolbarItem = {
  icon: ReactNode;
  label: string;
  labelHasKeyword?: ReactNode[] | false;
  hasBadge?: boolean;
  onClick?: () => void;
  pressed?: boolean;
};

const SPRING = { stiffness: 300, damping: 30, mass: 0.8 };

export function TooltipToolbar({ items, className, still = false, ...props }: { items: ToolbarItem[]; still?: boolean } & HTMLAttributes<HTMLDivElement>) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { paused } = usePauseMotion();
  const reduce = reduced || paused || still;

  const x = useSpring(0, { stiffness: 350, damping: 30 });
  const clipLeft = useSpring(0, SPRING);
  const clipRight = useSpring(79, SPRING);
  const opacity = useSpring(0, SPRING);
  const clipPath = useMotionTemplate`inset(0 ${clipRight}% 0 ${clipLeft}% round 10px)`;

  const width = (el: HTMLElement | null | undefined) => el?.getBoundingClientRect().width ?? 0;

  const show = (i: number) => {
    const btn = buttonRefs.current[i]?.getBoundingClientRect();
    const label = labelRefs.current[i]?.getBoundingClientRect();
    const tip = tooltipRef.current?.getBoundingClientRect();
    let before = 0;
    for (let j = 0; j < i; j++) before += width(labelRefs.current[j]);
    let after = 0;
    for (let j = i + 1; j < items.length; j++) after += width(labelRefs.current[j]);
    const total = labelRefs.current.reduce((s, el) => s + width(el), 0);
    const set = (mv: { set: (v: number) => void; jump: (v: number) => void }, v: number) => (reduce ? mv.jump(v) : mv.set(v));
    if (btn && tip && label) {
      const btnCenter = btn.left + btn.width / 2;
      const labelCenter = tip.left + before + label.width / 2;
      set(x, btnCenter - labelCenter);
    }
    set(clipLeft, total > 0 ? (before / total) * 100 : 20);
    set(clipRight, total > 0 ? (after / total) * 100 : 20);
    set(opacity, 1);
  };
  const hide = () => (reduce ? opacity.jump(0) : opacity.set(0));

  return (
    // left-to-right on purpose: the clip window is measured from the left, in every language
    <div dir="ltr" className={cn("relative text-white font-[family-name:var(--font-inter)]", inter.variable, className)} {...props}>
      <div ref={tooltipRef} className="pointer-events-none absolute bottom-14 left-0" aria-hidden>
        <m.div className="flex bg-black" style={{ opacity, x, clipPath }}>
          {items.map((item, i) => (
            <div key={i} ref={(el) => { labelRefs.current[i] = el; }} className="z-1 inline-flex h-8 items-center justify-center">
              <div className="flex items-center justify-center gap-2 whitespace-nowrap px-2 text-sm font-medium leading-tight tracking-tight">
                <span dir="auto">{item.label}</span>
                {item.labelHasKeyword && (
                  <span className="flex items-center justify-center gap-1">
                    {item.labelHasKeyword.map((k, j) => (
                      <span key={j} className="inline-flex size-5 items-center justify-center rounded-sm border border-white/30 p-0.5 text-xs text-white">{k}</span>
                    ))}
                  </span>
                )}
              </div>
            </div>
          ))}
        </m.div>
      </div>
      <div className="z-10 inline-flex items-center justify-center overflow-hidden p-2 rounded-full bg-black/95 backdrop-blur">
        {items.map((item, i) => (
          <button key={i} type="button" ref={(el) => { buttonRefs.current[i] = el; }}
            onMouseEnter={() => show(i)} onMouseLeave={hide}
            onFocus={() => show(i)} onBlur={hide} onClick={item.onClick} aria-pressed={item.pressed}
            className="toolbar-button flex cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[#121212]">
            <div className="group relative flex size-8 items-center justify-center rounded-full p-1.5 hover:bg-white/15" aria-hidden>
              {item.icon}
              {item.hasBadge && (
                <div className="absolute right-1.5 top-1.5 flex size-2 items-center justify-center rounded-full border-[1.7] border-black bg-sky-500 text-xs text-white group-hover:border-[#363636]" />
              )}
            </div>
            <span className="sr-only">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
