import { byId, type Check, type Condition, checksFor, kinds, type Kind, type Limits } from "./checks.ts";
import { type Tool, toleranceOf } from "./level.ts";
import { sayInches, saySlope } from "./numbers.ts";

export type Built = "before" | "after" | "unknown";
export type Answer = {
  check: string;
  /** Lengths, slopes, counts and pounds. */
  value?: number | null;
  answer?: "yes" | "no" | null;
  /** The check does not apply here. */
  skip?: boolean;
  /** The answer to the check's follow-up question. */
  unless?: "yes" | "no" | null;
  tool?: Tool | null;
};
export type State =
  | "meets" | "barrier"
  /** Fails the 2010 Standards, meets the 1991 ones, and nothing changed since. */
  | "protected"
  /** Would be protected if it is old enough, and nobody has said. */
  | "date"
  /** Inside the tool's error of the limit. */
  | "close"
  /** Needs the follow-up question answered. */
  | "ask"
  | "skipped" | "open"
  /** A fact other checks use, such as the size of the lot. */
  | "noted";
export type Finding = { check: Check; answer: Answer | undefined; state: State; say: string; note?: string; need?: number; /** Asked before this can be settled. */ follow?: { ask: string; note: string } };

const within = (v: number, l: Limits, room = 0) => (l.min === undefined || v >= l.min - room - 1e-6) && (l.max === undefined || v <= l.max + room + 1e-6);
export const sayValue = (c: Check, v: number) => (c.unit === "slope" ? saySlope(v) : c.unit === "in" ? sayInches(v) : c.unit === "lb" ? `${+v.toFixed(1)} ${v === 1 ? "pound" : "pounds"}` : String(v));

/** Accessible parking spaces a lot needs. 2010 Standards, table 208.2. */
export function parkingNeed(total: number): number {
  if (total < 1) return 0;
  const row = [[25, 1], [50, 2], [75, 3], [100, 4], [150, 5], [200, 6], [300, 7], [400, 8], [500, 9]].find(([up]) => total <= up);
  if (row) return row[1];
  return total <= 1000 ? Math.ceil(total * 0.02) : 20 + Math.ceil((total - 1000) / 100);
}
/** One in six, or part of six. 208.2.4 */
export const vanNeed = (total: number) => Math.ceil(parkingNeed(total) / 6);
/** The 1991 rule: one in eight, never fewer than one. 4.1.2(5)(b) */
export const oldVanNeed = (total: number) => Math.ceil(parkingNeed(total) / 8);
/** Ground-level play a child must be able to reach. Table 240.2.1.2 */
export function playNeed(up: number): number {
  if (up < 2) return 1;
  const row = [[4, 1], [7, 2], [10, 3], [13, 4], [16, 5], [19, 6], [22, 7], [25, 8]].find(([to]) => up <= to);
  return row ? row[1] : 8 + Math.ceil((up - 25) / 3);
}

const holds = (w: Condition | undefined, all: Map<string, Answer>): boolean => {
  if (!w) return true;
  const a = all.get(w.check);
  if (!a || a.skip) return false;
  if (w.unless && a.unless !== w.unless) return false;
  return w.is ? a.answer === w.is : typeof a.value === "number" && a.value > (w.over ?? 0);
};

export function judge(check: Check, all: Map<string, Answer>, built: Built): Finding {
  const a = all.get(check.id);
  const out = (state: State, say: string, more: Partial<Finding> = {}): Finding => ({ check, answer: a, state, say, ...more });
  if (!a || (!a.skip && a.answer == null && a.value == null)) return out("open", check.ask);
  if (a.skip) return out("skipped", "Does not apply here.");

  /** Fails the 2010 rule. Decides whether the older rule protects it. */
  const failed = (say: string, same: boolean, need?: number): Finding => {
    const v = a.value, only = built === "after" || same ? undefined : check.oldIf?.find((o) => typeof v !== "number" || within(v, o)), oldOk = same || (!!only && a.unless === "yes");
    if (only && a.unless == null) return out("ask", only.ask, { need, note: only.note, follow: only });
    if (oldOk && built === "before") return out("protected", say, { need, note: only?.note ?? check.oldNote ?? "It meets the 1991 Standards and has not changed since, so it may stay." });
    if (oldOk && built === "unknown") return out("date", say, { need, note: "It meets the 1991 Standards. If nothing here changed on or after March 15, 2012, it may stay." });
    return out("barrier", say, { need });
  };

  if (check.unit === "yesno") {
    if (a.answer === check.good) return out("meets", check.rule);
    if (check.unless && a.unless == null) return out("ask", check.unless.ask, { note: check.unless.note, follow: check.unless });
    if (check.unless && a.unless === "yes") return out("meets", check.unless.note);
    return failed(check.fail, check.old === "silent");
  }

  const v = a.value!;
  if (check.id === "parking.total" || check.id === "play.up") return out("noted", check.unit === "count" ? String(v) : "");
  if (check.id === "parking.spaces" || check.id === "parking.van") {
    const total = all.get("parking.total")?.value;
    if (typeof total !== "number") return out("ask", "Count all the spaces in the lot first. The size of the lot decides how many it needs.");
    const van = check.id === "parking.van", need = van ? vanNeed(total) : parkingNeed(total);
    if (v >= need) return out("meets", `${v} of ${total} spaces. This lot needs ${need}.`, { need });
    return failed(check.fail.replace("{v}", v ? String(v) : "No").replace("{spaces}", v === 1 ? "space" : "spaces").replace("{need}", String(need)), van && v >= oldVanNeed(total), need);
  }
  if (check.id === "play.ground") {
    const up = all.get("play.up")?.value;
    if (typeof up !== "number") return out("ask", "Count what is up on the structure first. That decides how many must be reachable from the ground.");
    const need = playNeed(up);
    return v >= need ? out("meets", `${v} can be reached. This play area needs ${need}.`, { need }) : failed(check.fail.replace("{v}", v ? String(v) : "No").replace("{pieces}", v === 1 ? "piece" : "pieces").replace("{need}", String(need)), false, need);
  }

  const said = sayValue(check, v), room = check.unit === "slope" && a.tool ? toleranceOf(a.tool, v) : 0;
  const limits: Limits = { min: check.min, max: check.max };
  const u = check.unless;
  // Too near the limit for this tool to settle, in either direction.
  if (room && check.max !== undefined && Math.abs(v - check.max) <= room && !(u && a.unless === "yes" && u.max !== undefined && v < u.max - room))
    return out("close", `${said} is too close to the limit of ${saySlope(check.max)} for ${a.tool === "phone" ? "a phone" : "this tool"} to settle.`, { note: a.tool === "phone" ? "Measure it again with a digital level." : "Measure it two or three times and enter the middle one." });
  if (within(v, limits)) return out("meets", said);
  const say = check.fail.replace("{v}", said);
  if (u && within(v, { min: u.min ?? check.min, max: u.max ?? check.max })) {
    if (a.unless === "yes") return out("meets", said, { note: u.note });
    if (a.unless == null) return out("ask", u.ask, { note: u.note, follow: u });
  }
  const old = check.old;
  const oldOk = old === "silent" || (typeof old === "object" && within(v, old));
  return failed(say, oldOk);
}

/** Every check at a stop, in walking order, leaving out those that earlier answers make pointless. */
export function judgeStop(kind: Kind, answers: Answer[], built: Built): Finding[] {
  const all = new Map(answers.map((a) => [a.check, a]));
  return checksFor(kind).filter((c) => holds(c.when, all) && !(c.not && holds(c.not, all))).map((c) => judge(c, all, built));
}
export const isDone = (f: Finding) => f.state !== "open" && f.state !== "ask";
export const stopName = (kind: Kind) => kinds[kind].one;
export { byId };
