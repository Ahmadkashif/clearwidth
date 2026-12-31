import { toPercent } from "./numbers.ts";
// Slope from a phone. A phone lying flat rarely reads zero on level ground: cases, camera bumps and the sensor itself add up to 1.8 degrees
// in one published test of two phones, which is nearly the whole difference between a level landing and a failed one.
// Two readings in the same place, the second with the phone turned end for end, cancel that error whatever it is.
// What is left is scale error, up to about 5% of the angle in the same test, and noise.
// Silva Fennica article 1114, table 3 (tree-height apps on two phones): https://silvafennica.fi/article/1114

export type Pass = { angle: number; heading: number | null; spread: number };
/** Degrees that the noise of holding a phone still leaves after averaging. Ours, not from the study. */
const NOISE = 0.2, SCALE = 0.055;

/** One pass: a second or two of angles along the phone's long side. */
export function pass(samples: { beta: number; alpha: number | null }[]): Pass | { error: string } {
  if (samples.length < 8) return { error: "The phone sent too few readings. Try again, or type the slope in." };
  const b = samples.map((s) => s.beta).sort((x, y) => x - y);
  const mid = b[b.length >> 1], spread = b[Math.floor(b.length * 0.9)] - b[Math.floor(b.length * 0.1)];
  if (Math.abs(mid) > 45) return { error: "Lay the phone flat on its back." };
  if (spread > 0.6) return { error: "The phone was moving. Lay it down, take your hand off, and try again." };
  const a = samples.map((s) => s.alpha).filter((x) => x !== null);
  return { angle: mid, spread, heading: a.length ? a[a.length >> 1] : null };
}

/** Two passes in one place, the phone turned end for end between them. */
export function slopeOf(one: Pass, two: Pass): { percent: number; tolerance: number; offset: number } | { error: string } {
  if (one.heading !== null && two.heading !== null) {
    const turned = Math.abs(((two.heading - one.heading + 540) % 360) - 180);
    if (turned < 140) return { error: "The phone was not turned round. Turn it end for end in the same spot, then read again." };
  }
  const angle = Math.abs(one.angle - two.angle) / 2, offset = (one.angle + two.angle) / 2;
  if (Math.abs(offset) > (one.heading === null || two.heading === null ? 2 : 6)) return { error: "The two readings don't match. Take off the case, use the same spot, and turn the phone end for end between readings." };
  const percent = toPercent(angle);
  return { percent, offset, tolerance: phoneTolerance(percent) };
}
export const phoneTolerance = (percent: number) => toPercent(NOISE) + SCALE * percent;
/** Digital levels are commonly marked to 0.1 degree. */
export const levelTolerance = () => toPercent(0.1);

export const tools = {
  tape: "Tape measure", level: "Digital level", phone: "Phone, read twice", rise: "Rise and run by tape", look: "By eye", scale: "Pull scale", given: "Number from another survey",
} as const;
export type Tool = keyof typeof tools;
export const toleranceOf = (tool: Tool, v: number) => (tool === "phone" ? phoneTolerance(v) : tool === "level" ? levelTolerance() : tool === "rise" ? 0.4 : 0);
