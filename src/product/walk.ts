import { z } from "zod";
import { checks, kinds, type Kind } from "../engine/checks.ts";
import { fixById } from "../engine/fixes.ts";
import type { Built } from "../engine/judge.ts";
import { type Tool, tools } from "../engine/level.ts";
import { buildPlan, type Comment, type PlacePlus, type PlanDocument, type Settings } from "../engine/plan.ts";
import { type PlaceKind, placeKinds, type Use } from "../engine/places.ts";
import type { StopIn } from "../engine/work.ts";
import { type Scoped } from "../server/scoped.ts";
import { dayOf, today } from "../server/zone.ts";

export type Place = { id: string; name: string; address: string; kind: PlaceKind; used: Use; created_at: string };
export type Stop = { id: string; place_id: string; kind: Kind; name: string; built: Built; sort: number };
export type Reading = {
  id: string; stop_id: string; check_id: string; value: number | null; answer: "yes" | "no" | null; skip: number; unless_answer: "yes" | "no" | null; tool: Tool | null; note: string; photo_id: string | null;
  fix: string | null; quantity: number | null; price: number | null; year: number | null; other_way: string | null; done_on: string | null; done_note: string | null; by_name: string; at: string;
};
export type PlanRow = Settings & { id: string; workspace_id: string; adopted_at: string | null; adopted_on: string | null; adopted_by: string | null; document: string | null; created_at: string };
export type CommentRow = Comment & { id: string; plan_id: string };

const keys = <T extends object>(o: T) => Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];
const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const yesno = z.enum(["yes", "no"]);
const day = z.iso.date("Choose a date.").refine((d) => d > "1990-01-01" && d < "2100-01-01", "Choose a real date.");
const used = z.coerce.number().int().min(1).max(4) as unknown as z.ZodType<Use>;

export const NewPlaces = z.object({ places: z.array(z.object({ name: text(120).min(1, "Give the place a name."), address: text(200).default(""), kind: z.enum(keys(placeKinds)), used })).min(1, "Add at least one place.").max(200) });
export const PlaceChange = z.object({ name: text(120).min(1, "Give the place a name."), address: text(200), kind: z.enum(keys(placeKinds)), used }).partial();
export const NewStop = z.object({ kind: z.enum(keys(kinds)), name: text(120).default("") });
export const StopChange = z.object({ name: text(120).min(1, "Give the stop a name."), built: z.enum(["before", "after", "unknown"]) }).partial();

const byCheck = new Map(checks.map((c) => [c.id, c]));
const most = { in: 1200, slope: 100, lb: 200, count: 20000, yesno: 0 } as const;
/** What the phone sends for one question. `at` is when it was answered, which may be long before it is sent. */
export const Given = z.object({
  check: z.string(), value: z.number().finite().min(0).nullish(), answer: yesno.nullish(), skip: z.boolean().default(false), unless: yesno.nullish(), tool: z.enum(keys(tools)).nullish(), note: text(1000).optional(), at: z.iso.datetime(), clear: z.boolean().default(false),
}).superRefine((g, ctx) => {
  const c = byCheck.get(g.check), bad = (message: string) => ctx.addIssue({ code: "custom", message });
  if (!c) return bad("That question does not exist.");
  if (g.clear || g.skip) return;
  if (c.unit === "yesno" ? g.value != null || !g.answer : g.answer != null || g.value == null) return bad(c.unit === "yesno" ? "Answer yes or no." : "Enter a number.");
  if (g.value != null && g.value > most[c.unit]) return bad("That number is too big. Check the unit.");
  if (c.unit === "count" && !Number.isInteger(g.value)) return bad("Enter a whole number.");
  if (g.tool === "phone" && c.unit !== "slope") return bad("A phone can only measure slope.");
});
export const Decision = z.object({
  fix: z.string().refine((f) => fixById.has(f), "Choose a fix from the list.").nullable(), quantity: z.number().min(0.1, "Enter a size above zero.").max(1e6).nullable(), price: z.number().min(0).max(1e8).nullable(), year: z.number().int().min(2000).max(2100).nullable(),
  other_way: text(500).nullable(), done_on: day.nullable(), done_note: text(500).nullable(),
}).partial();
export const Decide = z.object({ readings: z.array(z.string()).min(1).max(40), change: Decision });
export const PriceChange = z.object({ fix: z.string().refine((f) => fixById.has(f), "Choose a fix from the list."), price: z.number().min(0).max(1e8).nullable(), source: text(120).default("") });
export const PlanChange = z.object({
  official_name: text(100), official_title: text(100), official_contact: text(200), budget: z.number().int().min(0).max(1e9), start_year: z.number().int().min(2020).max(2100), add_percent: z.number().int().min(-50).max(300),
  staff_50: yesno, streets: yesno, streets_note: text(3000), coordinator: text(300), grievance: text(3000), notice: text(3000), alternate: text(500), public_note: text(3000), inspect_at: text(500), comments_until: day.nullable(),
}).partial();
export const Adopt = z.object({ name: text(100).min(2, "Type your full name."), on: day, sure: z.literal(true, "Tick the box to show you have read the plan.") });
export const NewComment = z.object({ name: text(100).default(""), place: text(120).default(""), body: text(3000).min(3, "Write your comment first."), website: z.string().max(200).default("") });
export const Answer = z.object({ answer: text(3000).min(1, "Write an answer first.") });

export const placesOf = (data: Scoped) => data.list<Place>("place", { order: "created_at", limit: 5000 });
/** Everything the engine needs, for all places or one. */
export type Loaded = Omit<PlacePlus, "stops"> & { stops: (Omit<StopIn, "answers"> & { sort: number; answers: AnswerRow[] })[] };
export function loadPlaces(data: Scoped, only?: string): Loaded[] {
  const stops = data.list<Stop>("stop", { order: "sort", limit: 100000, where: only ? { place_id: only } : {} }), readings = data.list<Reading>("reading", { limit: 1000000 });
  const by = new Map<string, Reading[]>();
  for (const r of readings) by.set(r.stop_id, [...(by.get(r.stop_id) ?? []), r]);
  return (only ? [data.get<Place>("place", only, "That place")] : placesOf(data)).map((p) => ({
    id: p.id, name: p.name, address: p.address, kind: p.kind, used: p.used,
    stops: stops.filter((s) => s.place_id === p.id).map((s) => ({ id: s.id, kind: s.kind, name: s.name, built: s.built, sort: s.sort, answers: (by.get(s.id) ?? []).map(asAnswer) })),
  }));
}
export const asAnswer = (r: Reading) => ({
  id: r.id, check: r.check_id, value: r.value, answer: r.answer, skip: !!r.skip, unless: r.unless_answer, tool: r.tool, note: r.note, photo: r.photo_id, at: r.at, by: r.by_name,
  fix: r.fix, quantity: r.quantity, price: r.price, year: r.year, otherWay: r.other_way, doneOn: r.done_on, doneNote: r.done_note,
});
export type AnswerRow = ReturnType<typeof asAnswer>;

export const nextYear = () => new Date().getFullYear() + 1;
export function draftOf(data: Scoped): PlanRow {
  const old = data.list<PlanRow>("plan", { where: { adopted_at: null }, limit: 1 })[0];
  if (old) return old;
  const made = data.insert<PlanRow>("plan", { start_year: nextYear() });
  return data.update<PlanRow>("plan", made.id, { start_year: +today({ id: made.workspace_id }).slice(0, 4) + 1 });
}
export const pricesOf = (data: Scoped) => Object.fromEntries(data.list<{ fix_id: string; price: number }>("price").map((p) => [p.fix_id, p.price]));
export const commentsOf = (data: Scoped) => data.list<CommentRow>("comment", { limit: 5000 });

/** The plan as it is now. An adopted row gives back the copy that was kept. */
export function documentOf(data: Scoped, town: string, row: PlanRow = draftOf(data)): PlanDocument {
  if (row.document) return JSON.parse(row.document) as PlanDocument;
  const { id: _, workspace_id: _w, adopted_at: _a, adopted_on: _o, adopted_by: _b, document: _d, created_at: _c, ...settings } = row, ws = { id: row.workspace_id };
  return buildPlan({ town, made: today(ws), places: loadPlaces(data), settings, prices: pricesOf(data), comments: commentsOf(data).map(({ name, body, place, created_at, answer, answered_by }) => ({ name, body, place, created_at: dayOf(ws, created_at), answer, answered_by })) });
}
export const safeName = (s: string) => s.replace(/[^\w -]+/g, "").trim().slice(0, 60) || "Plan";
