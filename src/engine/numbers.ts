/** Reads what people write for a length: 29, 29.5, 29 1/2, 2' 5", 2 ft 5 1/2 in. Inches, or null. */
export function inches(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/[″”“]|''/g, '"').replace(/[′’‘]/g, "'").replace(/½/g, " 1/2").replace(/¼/g, " 1/4").replace(/¾/g, " 3/4")
    .replace(/⅛/g, " 1/8").replace(/⅜/g, " 3/8").replace(/⅝/g, " 5/8").replace(/⅞/g, " 7/8").replace(/\s*(feet|foot|ft\.?)/g, "'").replace(/\s*(inches|inch|in\.?)$/g, '"').replace(/\s+/g, " ").trim();
  const m = /^(?:(\d+(?:\.\d+)?)')?\s*-?\s*(?:(\d+(?:\.\d+)?|\.\d+)?(?:(?:^|\s|-)?\s*(\d+)\/(\d+))?\s*"?)?$/.exec(t);
  if (!m || (!m[1] && !m[2] && !m[3]) || (t.startsWith("-"))) return null;
  if (m[3] && !m[2]) return +m[4] ? (+(m[1] ?? 0)) * 12 + +m[3] / +m[4] : null;
  if (m[3]) {
    // "29 1/2" is right. "291/2" can't be told apart, so it is refused.
    if (!/[\s-]\d+\/\d+/.test(t) || !+m[4] || m[2].includes(".")) return null;
    return (+(m[1] ?? 0)) * 12 + +m[2] + +m[3] / +m[4];
  }
  return (+(m[1] ?? 0)) * 12 + +(m[2] ?? 0);
}

const near = (n: number, step: number) => Math.round(n / step) * step;
const parts: Record<number, string> = { 1: "1/8", 2: "1/4", 3: "3/8", 4: "1/2", 5: "5/8", 6: "3/4", 7: "7/8" };
/** 29.5 as 29 1/2. Rounded to the nearest eighth. */
export function sayInches(n: number): string {
  const e = Math.round(n * 8), whole = Math.floor(e / 8), rest = e % 8;
  return `${whole || !rest ? whole : ""}${whole && rest ? " " : ""}${rest ? parts[rest] : ""} ${e > 0 && e <= 8 ? "inch" : "inches"}`;
}
/** Percent as 1:12 and 8.3%. */
export function saySlope(p: number): string {
  const pc = `${near(p, 0.1).toFixed(1).replace(/\.0$/, "")}%`;
  return p < 0.5 ? `${pc}, almost level` : `1:${(100 / p).toFixed(p > 2 ? 1 : 0).replace(/\.0$/, "")} (${pc})`;
}
export const toPercent = (degrees: number) => Math.tan((degrees * Math.PI) / 180) * 100;
export const toDegrees = (percent: number) => (Math.atan(percent / 100) * 180) / Math.PI;
export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
