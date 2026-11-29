/** Soffit CONFIG, the owner's exact values (Prompt 18, Appendix A). Recolour by changing these, never the shader. */
export const WORLD_CONFIG = {
  bgColor: "#062334", colorA: "#2b7be8", colorB: "#2bc8e8", colorC: "#4fe0d8", colorD: "#7fe8a0",
  ambient: 0.16, amount: 0.47, bounce: 0.64, bounceCurve: 2.2, breathe: 0.12, contrast: 2.98,
  cursor: 1, curve: 3.14, direct: 0.6, dither: 1.11, flow: 0.2, glow: 0.29, grain: 0, grainAnim: 0,
  horizon: 0.15, lacunarity: 2.23, lift: 0.09, maxDpr: 1, midpoint: 0.78, moteScale: 18,
  motes: 0.074, parallax: 0.01, rock: 0.3, roughness: 0.53, scale: 0.2, sink: 0.1, speed: 0.33,
  spillCentre: 0.12, spillFloor: 0.66, spillWidth: 1.91, spread: -2.03, steer: -0.24, sweep: 0.32,
  tilt: 2.96, vignette: 0.07, warp: 2.83, warpScale: 1.2,
};

/** The landing hero's dyed cloth: the same shader in harbour colours, slower and quieter (Prompt 18, section 3). */
export const CLOTH_CONFIG = {
  ...WORLD_CONFIG,
  bgColor: "#0B2233", colorA: "#1D4E6B", colorB: "#2E6E93", colorC: "#6FA8C8", colorD: "#E3EDF3",
  speed: 0.15, contrast: 2.2, motes: 0.03,
};

/** A light, slow breeze in harbour tints for the landing's how-it-works panel: cards and text stay readable on it. */
export const BREEZE_CONFIG = {
  ...WORLD_CONFIG,
  bgColor: "#E1EDF3", colorA: "#D2E3EC", colorB: "#BCD4E2", colorC: "#D9E7EF", colorD: "#F3F6F5",
  speed: 0.12, contrast: 1.6, motes: 0.02, glow: 0.12, vignette: 0.03,
};

/** The same breeze for the dark theme: deep indigo tints, so light text stays readable on it. */
export const BREEZE_DARK_CONFIG = {
  ...BREEZE_CONFIG,
  bgColor: "#0A1A24", colorA: "#0E2230", colorB: "#15324A", colorC: "#1D4560", colorD: "#275876",
};

/** The warm turn of the breeze, for alternate landing sections: dawn light on the paper, marigold only as a hint. */
export const DAWN_CONFIG = {
  ...BREEZE_CONFIG,
  bgColor: "#F1F5F5", colorA: "#E9F0F2", colorB: "#DFEBF0", colorC: "#EEF2F1", colorD: "#F3F6F5",
};

/** Dawn for the dark theme: night ink warmed toward marigold, so light text stays readable on it. */
export const DAWN_DARK_CONFIG = {
  ...BREEZE_CONFIG,
  bgColor: "#0B1418", colorA: "#13191F", colorB: "#221E1C", colorC: "#2C2520", colorD: "#172430",
};

/**
 * the helper's chat world: the owner's light in deeper teals, slower and quieter. The verbatim values sweep bright cyan
 * across a full-screen phone chat and drown the bubbles; this keeps the motion and lets the words lead.
 */
export const CHAT_CONFIG = {
  ...WORLD_CONFIG,
  colorA: "#0B3A5C", colorB: "#12557A", colorC: "#1B6E8C", colorD: "#2A8A9A",
  contrast: 1.8, glow: 0.14, motes: 0.04, speed: 0.22,
};

export type WorldConfig = typeof WORLD_CONFIG;

/** Storm recoloured to live in this world: red, crimson and magenta are kept for danger flags. */
export const BODY_COLORS = { core: "#163D54", mid: "#6FA8C8", rim: "#E3EDF3" };

export type EntityState = "idle" | "typing" | "thinking" | "listening" | "medical" | "error" | "emergency" | "still";

export type EntityTargets = {
  pulse: number; spinRate: number; gather: number; brightness: number; camZ: number;
  opacity: number; worldSpeed: number; frozen: boolean;
};

/**
 * What the helper's body and world ease toward in each steady state. Moments (sending, a reply, a keystroke, a spoken
 * word, the mic level) are impulses added on top by the engine; they decay on their own.
 * Emergency is absolute: nothing moves, so the call button and the emergency card are all that matter.
 */
export function entityTargets(state: EntityState): EntityTargets {
  const base: EntityTargets = { pulse: 0, spinRate: 0.03, gather: 0, brightness: 1.2, camZ: 7, opacity: 2, worldSpeed: 1, frozen: false };
  switch (state) {
    case "typing": return { ...base, gather: 0.02 };
    case "thinking": return { ...base, spinRate: 0.45, gather: 0.08, camZ: 6.2, worldSpeed: 1.6 };
    case "listening": return { ...base, brightness: 1.45 };
    case "medical": return { ...base, spinRate: 0.015, brightness: 0.9, camZ: 7.6 };
    case "error": return { ...base, spinRate: 0.01, brightness: 0.7 };
    case "emergency": return { ...base, spinRate: 0, opacity: 0.4, worldSpeed: 0, frozen: true };
    case "still": return { ...base, spinRate: 0, worldSpeed: 0, frozen: true };
    default: return base;
  }
}

/** Root-mean-square of a block of samples, for the mic level (0 = silence). */
export function rms(samples: ArrayLike<number>): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}
