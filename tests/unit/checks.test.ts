import { describe, expect, test } from "vitest";
import { type Check, checks, checksFor, type Kind, kinds, sources, STEEP } from "../../src/engine/checks.ts";
import { fixById, fixes, priceSources } from "../../src/engine/fixes.ts";
import { type Answer, type Built, judge, judgeStop, parkingNeed, playNeed, vanNeed } from "../../src/engine/judge.ts";

const given = (c: Check, a: Omit<Answer, "check">, others: Answer[] = []) => new Map([...others, { check: c.id, ...a }].map((x) => [x.check, x]));
const ruled = checks.filter((c) => c.fixes.length);

// What an ordinary building measures: the first value is a good one, the second a common bad one.
const usual: Record<string, [number, number]> = {
  "parking.width": [98, 90], "parking.aislewidth": [60, 54], "parking.slope": [1.5, 4.1], "parking.signheight": [62, 40],
  "route.slope": [3, 9], "route.cross": [1.5, 3.2], "route.width": [48, 30], "route.lip": [0, 1.25],
  "ramp.slope": [7.5, 14], "ramp.cross": [1, 3], "ramp.width": [42, 34], "ramp.rise": [24, 36], "ramp.railheight": [36, 31], "ramp.landing": [1, 6.2], "ramp.landinglength": [60, 48],
  "curb.slope": [7.8, 11.2], "curb.cross": [1, 3], "curb.width": [48, 30], "curb.sides": [9, 16], "curb.landing": [48, 20], "curb.lip": [0, 1],
  "entrance.width": [34, 29], "entrance.threshold": [0.5, 1.25], "entrance.landing": [1, 5], "entrance.latch": [24, 14], "entrance.bell": [44, 66], "entrance.between": [60, 30],
  "door.width": [33.5, 28], "door.latch": [18, 7], "door.push": [14, 6], "hall.head": [96, 77], "ramp.lip": [0, 1], "restroom.barstart": [12, 19.5], "door.depth": [72, 45.5], "door.force": [4, 12], "door.threshold": [0.25, 1],
  "hall.width": [44, 28], "counter.height": [34, 42], "counter.length": [36, 24], "counter.space": [60, 20],
  "restroom.door": [32, 26], "restroom.latch": [20, 7], "restroom.depth": [60, 45.5], "restroom.turn": [60, 44], "restroom.stall": [60, 40], "restroom.centre": [17, 21], "restroom.seat": [18, 15],
  "restroom.sidebar": [54, 48], "restroom.barheight": [34, 39], "restroom.paper": [8, 14], "restroom.sink": [33, 36], "restroom.mirror": [40, 43], "restroom.towels": [46, 60], "restroom.hook": [48, 63], "restroom.urinal": [17, 24],
  "fountain.spout": [35, 41], "controls.high": [47, 69], "controls.low": [18, 6], "controls.over": [44, 48], "stairs.railheight": [35, 30], "elevator.buttons": [46, 60],
  "kitchen.sink": [33, 36], "tables.height": [30, 36], "play.edge": [0, 8],
};

describe("every check a person can answer", () => {
  test("has its rule, section, instructions, a real fix and a 1991 section", () => {
    for (const c of checks) {
      expect(c.how.length, c.id).toBeGreaterThan(5);
      expect(c.ref, c.id).toMatch(/^(\d{3,4}(\.\d+)*|28 CFR 35\.133)$/);
      if (c.old !== "none") expect(c.oldRef ?? (c.fixes.length ? "" : "x"), c.id).not.toBe("");
      for (const f of c.fixes) expect(fixById.has(f), `${c.id} ${f}`).toBe(true);
      expect(c.id.startsWith(`${c.kind}.`)).toBe(true);
    }
    expect(new Set(checks.map((c) => c.id)).size).toBe(checks.length);
    expect(sources[2010].url).toMatch(/^https:\/\/www\.ada\.gov\//);
  });

  test.each(ruled.filter((c) => c.unit === "yesno").map((c) => [c.id, c] as const))("%s: the good answer passes and the bad one is a barrier, whatever its age", (_, c) => {
    const bad = c.good === "yes" ? "no" : "yes";
    for (const built of ["before", "after", "unknown"] as Built[]) {
      expect(judge(c, given(c, { answer: c.good }), built).state).toBe("meets");
      const f = judge(c, given(c, { answer: bad, unless: "no" }), built);
      expect(f.state).toBe(c.old !== "silent" || built === "after" ? "barrier" : built === "before" ? "protected" : "date");
      expect(f.say).toBe(c.fail);
    }
  });

  test.each(ruled.filter((c) => ["in", "lb", "slope"].includes(c.unit)).map((c) => [c.id, c] as const))("%s: an ordinary good value passes and an ordinary bad one is a barrier", (_, c) => {
    const pair = usual[c.id];
    expect(pair, `add ordinary values for ${c.id}`).toBeDefined();
    const [good, bad] = pair, tool = c.unit === "slope" ? "level" as const : "tape" as const;
    for (const built of ["before", "after", "unknown"] as Built[]) expect(judge(c, given(c, { value: good, tool }), built).state).toBe("meets");
    const now = judge(c, given(c, { value: bad, tool }), "after");
    expect(now.state).toBe("barrier");
    expect(now.say).not.toMatch(/\{|NaN|undefined/);
    const old = judge(c, given(c, { value: bad, tool, unless: "no" }), "before").state;
    // A bad value may only be forgiven where the 1991 rule really was different.
    if (c.old === "same" || c.old === "none") expect(old).toBe("barrier");
    if (c.old === "silent") expect(old).toBe("protected");
  });

  test.each(ruled.filter((c) => c.unit !== "yesno" && (c.min !== undefined || c.max !== undefined)).map((c) => [c.id, c] as const))("%s: exactly on the limit passes", (_, c) => {
    if (c.min !== undefined) expect(judge(c, given(c, { value: c.min }), "after").state).toBe("meets");
    if (c.max !== undefined) expect(judge(c, given(c, { value: c.max }), "after").state).toBe("meets");
  });

  test.each(checks.filter((c) => c.unless && c.unit !== "yesno").map((c) => [c.id, c] as const))("%s: asks its follow-up only between the two limits", (_, c) => {
    const u = c.unless!, mid = u.max !== undefined ? (c.max! + u.max) / 2 : (c.min! + u.min!) / 2, beyond = u.max !== undefined ? u.max * 1.5 : u.min! * 0.8;
    expect(judge(c, given(c, { value: mid }), "after").state).toBe("ask");
    expect(judge(c, given(c, { value: mid, unless: "yes" }), "after").state).toBe("meets");
    expect(judge(c, given(c, { value: mid, unless: "no" }), "after").state).toBe("barrier");
    expect(judge(c, given(c, { value: beyond, unless: "yes" }), "after").state).toBe("barrier");
  });

  test("skipping and not answering are kept apart", () => {
    const c = checks.find((x) => x.id === "fountain.spout")!;
    expect(judge(c, new Map(), "after").state).toBe("open");
    expect(judge(c, given(c, { skip: true }), "after").state).toBe("skipped");
    expect(judge(c, given(c, { value: 0 }), "after").state).toBe("meets");
  });

  test.each(Object.keys(kinds) as Kind[])("a stop of the kind %s starts with an open question and can be finished", (kind) => {
    const good = checksFor(kind).map((c): Answer => ({ check: c.id, answer: c.unit === "yesno" ? c.good! : null, value: c.unit === "yesno" ? null : c.id === "parking.total" ? 40 : c.id === "parking.spaces" ? 2 : c.id === "parking.van" ? 1 : c.id === "play.up" ? 6 : c.id === "play.ground" ? 3 : usual[c.id][0] }));
    expect(judgeStop(kind, [], "after")[0].state).toBe("open");
    const states = judgeStop(kind, good, "after").map((f) => f.state);
    expect(states.every((s) => s === "meets" || s === "noted"), states.join()).toBe(true);
  });
});

// Where the 1991 rule allowed something only in some cases, the person is asked which case it is.
// Each row: the check, a value it failed with, and a value the older rule never allowed.
const olderCases: [string, number | "no", number | null][] = [
  ["restroom.sidebar", 52, 51], ["restroom.sidebar", 53, 48], ["restroom.paper", 14, null], ["restroom.stall", 50, 34], ["restroom.stall", 36, 35], ["fountain.knees", "no", null], ["meeting.hearing", "no", null],
  ["counter.height", 42, null], ["counter.length", 24, null], ["entrance.bell", 52, 56], ["entrance.bell", 10, 8], ["restroom.towels", 54, 55], ["restroom.hook", 53, 63], ["controls.high", 52, 56], ["controls.low", 9, 6], ["elevator.buttons", 54, 60],
];
test("every check with an older case is tested", () => { expect(new Set(olderCases.map(([id]) => id))).toEqual(new Set(checks.filter((c) => c.oldIf).map((c) => c.id))); });
test.each(olderCases)("%s at %s: the 1991 rule may protect it", (id, v, never) => {
  const c = checks.find((x) => x.id === id)!, at = (built: Built, unless: "yes" | "no" | null, value = v) => judge(c, given(c, { ...(typeof value === "number" ? { value } : { answer: value }), unless }), built);
  expect(at("before", null).state).toBe("ask"); expect(at("before", null).follow!.ask).toMatch(/\?$/);
  expect(at("before", "yes").state).toBe("protected"); expect(at("before", "yes").note).toMatch(/1991/);
  expect(at("before", "no").state).toBe("barrier");
  expect(at("after", null).state).toBe("barrier"); expect(at("after", "yes").state).toBe("barrier");
  expect(at("unknown", null).state).toBe("ask"); expect(at("unknown", "yes").state).toBe("date"); expect(at("unknown", "no").state).toBe("barrier");
  if (never !== null) expect(at("before", "yes", never).state).toBe("barrier");
});
test("no check says the older rule was the same and then that it was different", () => {
  // The van count works out both rules in the code.
  expect(checks.filter((c) => c.old === "same" && c.oldNote && c.id !== "parking.van").map((c) => c.id)).toEqual([]);
  expect(checks.filter((c) => c.oldIf && (c.unless || c.old !== "same" || !c.oldRef)).map((c) => c.id)).toEqual([]);
});
test("one van space in eight was enough in 1991", () => {
  const c = checks.find((x) => x.id === "parking.van")!, at = (built: Built) => judge(c, given(c, { value: 1 }, [{ check: "parking.total", value: 300 }]), built).state;
  expect([at("before"), at("after"), at("unknown")]).toEqual(["protected", "barrier", "date"]);
});

test("a phone can't settle a slope near the limit, a level can", () => {
  const c = checks.find((x) => x.id === "ramp.slope")!;
  for (const v of [7.9, 8.4, 8.9]) expect(judge(c, given(c, { value: v, tool: "phone" }), "after").state, String(v)).toBe("close");
  expect(judge(c, given(c, { value: 6, tool: "phone" }), "after").state).toBe("meets");
  expect(judge(c, given(c, { value: 13.5, tool: "phone" }), "after").state).toBe("barrier");
  expect(judge(c, given(c, { value: 8.9, tool: "level" }), "after").state).toBe("ask");
  expect(judge(c, given(c, { value: 8.9, tool: "level", unless: "no" }), "after").state).toBe("barrier");
});

test("parking and play tables match the Standards", () => {
  expect([1, 25, 26, 50, 75, 100, 150, 200, 300, 400, 500, 501, 1000, 1001, 1100, 1101].map(parkingNeed)).toEqual([1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 11, 20, 21, 21, 22]);
  expect([10, 200, 201, 500].map(vanNeed)).toEqual([1, 1, 2, 2]);
  expect([0, 1, 2, 4, 5, 7, 8, 11, 14, 17, 20, 23, 25, 26, 28, 29].map(playNeed)).toEqual([1, 1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 8, 9, 9, 10]);
});
test("a lot is judged by its own size", () => {
  const say = (total: number | null, spaces: number, van = 1) => judgeStop("parking", [...(total === null ? [] : [{ check: "parking.total", value: total }]), { check: "parking.spaces", value: spaces }, { check: "parking.van", value: van }], "after").filter((f) => ["parking.spaces", "parking.van"].includes(f.check.id)).map((f) => f.state);
  expect(say(30, 1)).toEqual(["barrier", "meets"]);
  expect(say(30, 2)).toEqual(["meets", "meets"]);
  expect(say(30, 2, 0)).toEqual(["meets", "barrier"]);
  expect(say(null, 2)).toEqual(["ask", "ask"]);
});
test("slope limits are the ratios in the Standards", () => {
  expect(STEEP["1:12"]).toBeCloseTo(8.333, 3); expect(STEEP["1:48"]).toBeCloseTo(2.083, 3);
});

test("every fix names its price source or says it needs a quote, and is used", () => {
  const used = new Set(checks.flatMap((c) => c.fixes));
  for (const f of fixes) {
    expect(used.has(f.id), f.id).toBe(true);
    expect(f.price === null, f.id).toBe(f.from === null);
    if (f.from) expect(priceSources[f.from].url).toMatch(/^https/);
    for (const c of f.covers ?? []) expect(fixById.has(c), `${f.id} covers ${c}`).toBe(true);
  }
});

test("a stepped entrance needs a ramp only when there is no other way in, and otherwise a sign", () => {
  const at = (unless: "yes" | "no" | null) => judgeStop("entrance", [{ check: "entrance.stepfree", answer: "no", unless }], "after").map((f) => [f.check.id, f.state]);
  expect(at(null)[0]).toEqual(["entrance.stepfree", "ask"]);
  expect(at("no")[0]).toEqual(["entrance.stepfree", "barrier"]);
  expect(at("no").map((x) => x[0])).toContain("entrance.width");
  expect(at("yes").slice(0, 2)).toEqual([["entrance.stepfree", "meets"], ["entrance.sign", "open"]]);
  expect(at("yes").map((x) => x[0])).not.toContain("entrance.width");
});
