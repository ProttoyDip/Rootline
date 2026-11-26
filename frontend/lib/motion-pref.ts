"use client";

import { useSyncExternalStore } from "react";

/** Site-wide "Pause motion" preference (WCAG 2.2.2). Stops the landing crowd and the rolling doors. */
const KEY = "rootline-pause-motion";
const EVENT = "rootline-motion-pref";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function usePausedMotion(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function setPausedMotion(paused: boolean) {
  try {
    localStorage.setItem(KEY, paused ? "1" : "0");
  } catch {
    /* storage blocked: nothing persists, the page still re-reads on the event */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The reader asked their browser to save data: show the still crowd, load no canvas or sprite. */
export function useSaveData(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData),
    () => false,
  );
}
