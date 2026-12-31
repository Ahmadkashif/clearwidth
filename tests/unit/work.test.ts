import { describe, expect, test } from "vitest";
import { checks, type Kind } from "../../src/engine/checks.ts";
import { fixes } from "../../src/engine/fixes.ts";
import { type Pass, pass, slopeOf } from "../../src/engine/level.ts";
import { inches, sayInches, saySlope, toDegrees } from "../../src/engine/numbers.ts";
import { guessKind, type PlaceKind, placeKinds, readPlaces } from "../../src/engine/places.ts";
import { type Choice, type PlaceIn, schedule, survey, type Work } from "../../src/engine/work.ts";
import type { Answer } from "../../src/engine/judge.ts";

const place = (kind: Kind, answers: (Answer & Choice)[], more: Partial<PlaceIn> = {}): PlaceIn => ({ id: "p", name: "Town Hall", used: 4, stops: [{ id: "s", kind, name: "Stop", built: "after", answers }], ...more });

describe("lengths", () => {
  test.each([["29", 29], ["29.5", 29.5], ["29 1/2", 29.5], ["29-1/2", 29.5], ["29½", 29.5], ['29 1/2"', 29.5], ["1/4", 0.25], ["2' 5\"", 29], ["2 ft 5 1/2 in", 29.5], ["5'", 60], ["0", 0], ["18 in", 18], ["36 inches", 36], [".5", 0.5], ["2’ 5”", 29]])("%s", (t, n) => expect(inches(t)).toBeCloseTo(n, 6));
  test.each(["", "wide", "291/2", "1/0", "-4", "29 1/2 1/2", "3x4"])("refuses %s", (t) => expect(inches(t)).toBeNull());
  test("says them back", () => {
    expect([29.5, 0.25, 1, 0, 18.25, 60].map(sayInches)).toEqual(["29 1/2 inches", "1/4 inch", "1 inch", "0 inches", "18 1/4 inches", "60 inches"]);
    expect([100 / 12, 5, 100 / 48, 0.2, 11.2].map(saySlope)).toEqual(["1:12 (8.3%)", "1:20 (5%)", "1:48 (2.1%)", "0.2%, almost level", "1:8.9 (11.2%)"]);
  });
});

describe("slope by phone", () => {
  const read = (beta: number, alpha: number | null, jitter = 0.05) => pass(Array.from({ length: 40 }, (_, i) => ({ beta: beta + jitter * Math.sin(i * 2.1), alpha }))) as Pass;
  test("turning the phone round cancels its own error, for any error up to 5 degrees", () => {
    for (const truth of [0, 1, 2.08, 5, 8.33, 11]) for (const off of [-5, -1.8, 0, 0.4, 1.8, 5]) {
      const r = slopeOf(read(toDegrees(truth) + off, 10), read(-toDegrees(truth) + off, 191));
      if ("error" in r) throw new Error(r.error);
      expect(Math.abs(r.percent - truth)).toBeLessThan(0.15);
      expect(r.offset).toBeCloseTo(off, 1);
    }
  });
  test("two readings without turning are refused, not read as level", () => {
    expect(slopeOf(read(4.8, 10), read(4.8, 12))).toHaveProperty("error");
    expect(slopeOf(read(4.8, null), read(4.8, null))).toHaveProperty("error");
  });
  test("a moving, upright or silent phone is refused", () => {
    expect(read(3, 10, 2)).toHaveProperty("error");
    expect(read(80, 10)).toHaveProperty("error");
    expect(pass([])).toHaveProperty("error");
  });
});

describe("places", () => {
  test.each([["Town Hall", "townhall"], ["Fire House Museum", "museum"], ["Ledges Golf Club", "other"], ["Beachgrounds Park", "park"], ["Nauset Light Beach", "beach"], ["Main Street sidewalk", "sidewalk"], ["Police Department", "police"], ["DPW", "works"], ["Council on Aging", "senior"], ["Public Library", "library"], ["Fire Station 2", "fire"], ["Transfer Station", "transfer"], ["Library parking lot", "lot"], ["Tennis Courts", "field"], ["Elm Street Playground", "playground"], ["Evergreen Cemetery", "cemetery"], ["Community Center", "community"], ["Plains Elementary School", "school"], ["Beach restrooms", "restrooms"], ["Pump house 3", "other"]] as [string, PlaceKind][])("%s is a %s", (n, k) => expect(guessKind(n)).toBe(k));
  test.each(Object.entries(placeKinds))("%s starts with stops that can be walked", (_, k) => {
    expect(k.stops.length).toBeGreaterThan(0);
    const s = survey([{ id: "p", name: k.name, used: 3, stops: k.stops.map(([kind], i) => ({ id: String(i), kind, name: kind, built: "unknown", answers: [] })) }]);
    expect(s.asked).toBeGreaterThan(3); expect(s.answered).toBe(0); expect(s.barriers).toEqual([]);
  });
  test("reads a pasted list", () => {
    expect(readPlaces("Name, Address\n1. Town Hall, 2 Main St\n• Riverside Park\n\n- town hall\nLibrary\t14 Elm St").map((p) => [p.name, p.address, p.kind])).toEqual([["Town Hall", "2 Main St", "townhall"], ["Riverside Park", "", "park"], ["Library", "14 Elm St", "library"]]);
  });
});

describe("work and cost", () => {
  test("every fix offered can be chosen, priced and planned", () => {
    for (const c of checks) for (const f of c.fixes) {
      const need: Answer[] = c.id === "play.ground" ? [{ check: "play.up", value: 9 }] : c.kind === "parking" ? [{ check: "parking.total", value: 60 }] : [];
      const bad: Answer & Choice = { check: c.id, fix: f, ...(c.unit === "yesno" ? { answer: c.good === "yes" ? "no" : "yes", unless: "no" } : { value: c.max !== undefined ? c.max * 3 + 1 : c.unit === "count" ? 0 : c.min! / 3 }) };
      const lead: Answer[] = c.when ? [c.when.is ? { check: c.when.check, answer: c.when.is, unless: c.when.unless } : { check: c.when.check, value: c.when.over! + 2 }] : [];
      const s = survey([place(c.kind, [...need, ...lead.filter((l) => !need.some((n) => n.check === l.check)), bad])]);
      const w = s.works.find((x) => x.barriers.some((b) => b.finding.check.id === c.id))!;
      expect(w, `${c.id} ${f}`).toBeDefined();
      expect(w.fix.id).toBe(f);
      if (w.fix.price === null) { expect(w.cost).toBeNull(); expect(s.unpriced).toBeGreaterThan(0); } else expect(w.cost).toBeGreaterThan(0);
    }
  });
  test("one job that removes two barriers is paid for once", () => {
    const s = survey([place("curb", [{ check: "curb.slope", value: 11.2 }, { check: "curb.landing", value: 10 }, { check: "curb.lip", value: 0.5 }])]);
    expect(s.barriers).toHaveLength(3); expect(s.works).toHaveLength(1); expect(s.total).toBe(1250);
  });
  test("a big job covers a smaller one through one in between, and every pair of fixes at a stop can be costed", () => {
    const s = survey([place("ramp", [{ check: "ramp.slope", value: 14 }, { check: "ramp.rise", value: 20 }, { check: "ramp.rails", answer: "yes" }, { check: "ramp.railheight", value: 30 }, { check: "ramp.ends", answer: "no" }])]);
    expect(s.works.map((w) => w.fix.id)).toEqual(["ramp-rebuild"]);
    for (const a of checks) for (const b of checks) if (a.kind === b.kind && a.id < b.id) for (const fa of a.fixes) for (const fb of b.fixes) {
      const bad = (c: typeof a, fix: string): Answer & Choice => ({ check: c.id, fix, unless: "no", ...(c.unit === "yesno" ? { answer: c.good === "yes" ? "no" : "yes" } : { value: c.max !== undefined ? c.max * 3 + 1 : (c.min ?? 1) / 3 }) });
      const r = survey([place(a.kind, [bad(a, fa), bad(b, fb)])]);
      expect(r.works.flatMap((w) => w.barriers)).toHaveLength(r.barriers.length);
    }
  });
  test("finished work does not hide work still to do, and is not in the bill", () => {
    const s = survey([place("restroom", [{ check: "restroom.turn", value: 40, doneOn: "2027-02-01" }, { check: "restroom.mirror", value: 44 }])]);
    expect(s.done).toHaveLength(1); expect(s.works.map((w) => w.fix.id)).toEqual(["mirror"]); expect(s.total).toBe(50);
  });
  test("moving the program instead of building costs nothing and is listed", () => {
    const s = survey([place("hall", [{ check: "hall.level", answer: "no", otherWay: "Hearings moved to the ground floor" }])]);
    expect(s.works).toEqual([]); expect(s.otherWays).toHaveLength(1);
  });
  test("own prices, the price list and the added percent", () => {
    const at = (c: Choice, prices = {}, add = 0) => survey([place("restroom", [{ check: "restroom.mirror", value: 44, ...c }])], prices, add).works[0];
    expect(at({}).cost).toBe(50); expect(at({}, { mirror: 80 }).cost).toBe(80); expect(at({}, {}, 20).cost).toBe(60);
    expect(at({ price: 75, quantity: 2 }, { mirror: 80 }, 20)).toMatchObject({ cost: 150, priceNote: "Your price for this job" });
    expect(at({ price: 0 }).cost).toBe(0);
  });
  test("short of three accessible spaces means pricing three", () => {
    const s = survey([place("parking", [{ check: "parking.total", value: 90 }, { check: "parking.spaces", value: 1 }])]);
    expect(s.works[0]).toMatchObject({ quantity: 3, cost: 2100 });
  });
  test("busy places come before quiet ones, and stopping comes before slowing", () => {
    const quiet = place("restroom", [{ check: "restroom.bars", answer: "no" }], { id: "q", name: "Cemetery", used: 1 });
    const busy = place("restroom", [{ check: "restroom.mirror", value: 44 }, { check: "restroom.bars", answer: "no" }]);
    expect(survey([quiet, busy]).works.map((w) => [w.place.used, w.fix.id])).toEqual([[4, "grab-bar"], [4, "mirror"], [1, "grab-bar"]]);
  });
});

describe("schedule", () => {
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const work = (cost: number | null, score: number, pinned: number | null = null, key = String(rnd())) => ({ key, cost, score, pinned, year: null, fix: fixes[0], barriers: [] } as unknown as Work);
  test("never spends more than has been saved, loses nothing, and places all it can (500 random plans)", () => {
    for (let i = 0; i < 500; i++) {
      const budget = 1000 + Math.floor(rnd() * 40000), ws = Array.from({ length: 1 + Math.floor(rnd() * 25) }, () => work(rnd() < 0.1 ? null : Math.floor(rnd() * 30000), rnd() * 100));
      const { years, never } = schedule(ws, 2027, budget);
      expect(years.flatMap((y) => y.works).length + never.length).toBe(ws.length);
      let sum = 0; for (const y of years) { sum += y.cost; expect(sum).toBeLessThanOrEqual(budget * (y.year - 2026) + 1); expect(y.over).toBe(false); expect(y.left).toBeCloseTo(budget * (y.year - 2026) - sum, 3); }
      expect(years.map((y) => y.year)).toEqual(years.map((_, k) => 2027 + k));
    }
  });
  test("a year someone chose is kept, and overspending is said", () => {
    const { years } = schedule([work(30000, 5, 2027), work(400, 9)], 2027, 10000);
    expect(years[0]).toMatchObject({ year: 2027, over: true });
    expect(years[0].works).toHaveLength(1);
  });
  test("small jobs go first, and a job too big for one year waits until it is saved for", () => {
    const { years } = schedule([work(25000, 90, null, "big"), work(200, 1, null, "small")], 2027, 10000);
    expect(years.map((y) => y.works.map((w) => w.key))).toEqual([["small"], [], ["big"]]);
  });
  test("with no budget nothing that costs money is scheduled", () => {
    const { never } = schedule([work(100, 1), work(0, 1)], 2027, 0);
    expect(never).toHaveLength(1);
  });
});
