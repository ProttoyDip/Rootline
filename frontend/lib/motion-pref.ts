"use client";

import { useSyncExternalStore } from "react";

/**
 * The site-wide "Pause motion" switch (WCAG 2.2.2). `html.motion-ok` is set before first paint by
 * `motionArmScript` when the reader has not asked for reduced motion and has not paused motion here;
 * CSS animations run only under it. Content never depends on it.
 */
const KEY = "rootline-pause-motion";
const EVENT = "motionpref";

/** Screens used in a crisis: no motion, no reveal, no smooth scroll, no light. */
export const CRISIS_PATHS = ["/emergency", "/encounter", "/family", "/safe"];

/** Runs before paint (inline in <head>). */
export const motionArmScript = `(function(){try{var d=document.documentElement,p=localStorage.getItem('${KEY}')==='1';if(!p&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('motion-ok')}if(sessionStorage.getItem('heroSeen')){d.classList.add('hero-seen')}}catch(e){}})();`;

function readPaused(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function reducedByOs(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Whether motion may play now: not reduced by the OS and not paused here. */
export function motionAllowed(): boolean {
  return typeof window !== "undefined" && !reducedByOs() && !readPaused();
}

export function setPaused(paused: boolean) {
  try {
    localStorage.setItem(KEY, paused ? "1" : "0");
  } catch {
    /* storage blocked: nothing persists */
  }
  document.documentElement.classList.toggle("motion-ok", !paused && !reducedByOs());
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync = () => {
    document.documentElement.classList.toggle("motion-ok", motionAllowed());
    cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", sync);
  mq.addEventListener("change", sync);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", sync);
    mq.removeEventListener("change", sync);
  };
}

/** `paused` is also true when the OS asks for reduced motion. */
export function usePauseMotion() {
  const chosen = useSyncExternalStore(subscribe, readPaused, () => false);
  const reduced = useSyncExternalStore(subscribe, reducedByOs, () => false);
  return { paused: chosen || reduced, reducedByOs: reduced, setPaused };
}

/** The reader asked their browser to save data: show the still crowd, load no canvas or sprite. */
export function useSaveData(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData),
    () => false,
  );
}
