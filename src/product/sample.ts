import { type Check, checksFor, kinds } from "../engine/checks.ts";
import type { Built } from "../engine/judge.ts";
import { type PlaceKind, placeKinds, type Use } from "../engine/places.ts";
import { type PlaceIn, survey } from "../engine/work.ts";

type Bad = Record<string, number | "yes" | "no" | { v: number | "yes" | "no"; unless?: "yes" | "no"; note?: string; tool?: string } | null>;
export type Walk = { name: string; address: string; kind: PlaceKind; used: Use; ago: number; built?: "before" | "after" | "unknown"; bad: Bad };

/** An answer that meets the rule, for everything the sample says nothing special about. */
export function fine(c: Check): number | "yes" | "no" {
  const set: Record<string, number> = { "parking.total": 32, "parking.spaces": 2, "parking.van": 1, "play.up": 5, "play.ground": 3, "ramp.rise": 14, "restroom.barstart": 10, "restroom.mirror": 38 };
  if (c.unit === "yesno") return c.good!;
  if (c.id in set) return set[c.id];
  if (c.unit === "slope") return c.max! > 5 ? 7.1 : c.max! > 3 ? 3.2 : 1.2;
  if (c.min !== undefined && c.max !== undefined) return (c.min + c.max) / 2;
  return c.min !== undefined ? c.min + 2 : c.max! > 1 ? c.max! - 2 : c.max! / 2;
}
// null means nobody has answered yet.
export const walks: Walk[] = [
  { name: "Town Hall", address: "12 Main Street", kind: "townhall", used: 4, ago: 330, built: "before", bad: {
    "parking.van": 0, "parking.sign": "no", "route.lip": { v: 0.75, note: "Root under the third slab." }, "entrance.handle": "no", "counter.height": { v: 42, unless: "no", note: "Clerk's counter. The assessor's is the same." }, "restroom.pipes": "no", "restroom.mirror": 44, "restroom.centre": 19.5, "meeting.hearing": { v: "no", unless: "no" }, "controls.high": { v: 53, unless: "yes" }, "fountain.two": "no" } },
  { name: "Library", address: "30 Main Street", kind: "library", used: 4, ago: 325, built: "after", bad: {
    "entrance.width": 30.5, "hall.width": 31, "restroom.towels": 54, "restroom.bars": "no", "tables.height": 26.5 } },
  { name: "Senior Center", address: "4 Mill Lane", kind: "senior", used: 4, ago: 40, built: "unknown", bad: {
    "route.slope": { v: 6.4, unless: "no", tool: "level" }, "entrance.stepfree": { v: "no", unless: "no", note: "Two steps at the front door, 14 inches in all. The kitchen door has one step." }, "restroom.turn": 52, "restroom.towels": { v: 52, unless: "yes" }, "kitchen.knees": "no", "tables.one": "yes" } },
  { name: "Riverside Park", address: "River Road", kind: "park", used: 3, ago: 32, built: "after", bad: {
    "parking.total": 48, "parking.spaces": 1, "parking.paint": "no", "route.lip": { v: 1.5, note: "Tree root by the second bench." }, "route.cross": { v: 2.3, tool: "phone" }, "restroom.stall": 56, "tables.path": "no", "play.surface": "no", "play.edge": 6, "fountain.spout": 39 } },
  { name: "Transfer Station", address: "Quarry Road", kind: "transfer", used: 3, ago: 6, built: "after", bad: {
    "controls.high": 58, "controls.space": null, "controls.grip": null, "controls.over": null, "counter.height": null, "counter.length": null, "counter.space": null } },
];


/** The sample town's work for the home page, made by the same engine. */
export function sampleWork() {
  const places: PlaceIn[] = walks.map((w) => ({ id: w.name, name: w.name, used: w.used, stops: placeKinds[w.kind].stops.map(([kind, name], n) => ({
    id: `${w.name}${n}`, kind, name: name ?? kinds[kind].one, built: (w.built ?? "unknown") as Built,
    answers: checksFor(kind).flatMap((c) => { const b = c.id in w.bad ? w.bad[c.id] : fine(c); if (b === null) return []; const v = typeof b === "object" ? b.v : b; return [{ check: c.id, value: typeof v === "number" ? v : null, answer: typeof v === "string" ? v : null, unless: typeof b === "object" ? b.unless ?? null : null, price: c.id === "entrance.stepfree" && w.kind === "senior" ? 21500 : null }]; }),
  })) }));
  return survey(places).works.map((w) => ({ key: w.key, place: w.place.name, stop: w.stop.name, fix: w.fix.name, cost: w.cost, score: w.score }));
}
