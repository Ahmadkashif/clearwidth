import { sources } from "./checks.ts";
import { priceSources } from "./fixes.ts";
import { judgeStop } from "./judge.ts";
import { type PlaceKind, placeKinds, uses } from "./places.ts";
import { type PlaceIn, type Prices, schedule, survey, type Work } from "./work.ts";

export type Settings = {
  official_name: string; official_title: string; official_contact: string;
  budget: number; start_year: number; add_percent: number;
  staff_50: string; streets: string; streets_note: string;
  coordinator: string; grievance: string; notice: string; alternate: string;
  public_note: string; inspect_at: string; comments_until: string | null;
};
export type Comment = { name: string; body: string; place: string; created_at: string; answer: string | null; answered_by: string | null };
export type PlacePlus = PlaceIn & { kind: PlaceKind; address: string };

export type Job = {
  key: string; place: string; stop: string; problems: { say: string; ref: string; question: string; note: string; photo: string | null; reading: string; /** This fix is its own, not one that a bigger job covers. */ own: boolean }[];
  /** Every fix that would remove all of the job's own barriers. */
  options: string[];
  fix: string; fixId: string; method: string; quantity: number; units: string; price: number | null; cost: number | null; priceNote: string; sizeGuessed: boolean;
  why: string; year: number | null; pinned: boolean; doneOn: string | null; doneNote: string;
};
export type Kept = { place: string; stop: string; say: string; ref: string; note: string; reading: string };
export type Need = { id: string; say: string; ref: string; ok: boolean; must: boolean; where: string };
/** The whole plan as plain data. The page, the PDF, the spreadsheet and an adopted copy are all made from this. */
export type PlanDocument = {
  version: 1; town: string; made: string; settings: Settings;
  adopted: { on: string; by: string } | null;
  places: { name: string; address: string; kind: string; used: string; asked: number; answered: number; barriers: number; cost: number; unpriced: number }[];
  jobs: Job[]; done: Job[]; years: { year: number; cost: number; left: number; over: boolean; jobs: string[] }[]; never: string[];
  protected: Kept[]; dates: Kept[]; close: Kept[]; other: Kept[];
  totals: { barriers: number; cost: number; unpriced: number; asked: number; answered: number; done: number; guessed: number };
  comments: Comment[]; needs: Need[];
  priceSources: { name: string; year: number; what: string; url: string }[];
};

type Extra = { note?: string; photo?: string | null; doneNote?: string | null; at?: string };
const job = (w: Work): Job => ({
  key: w.key, place: w.place.name, stop: w.stop.name,
  problems: w.barriers.map((b) => { const a = b.finding.answer as unknown as Extra; return { say: b.finding.say, ref: b.finding.check.ref, question: b.finding.check.id, note: a.note ?? "", photo: a.photo ?? null, reading: (a as { id?: string }).id ?? "", own: b.fix.id === w.fix.id }; }),
  options: w.barriers.filter((b) => b.fix.id === w.fix.id).map((b) => b.finding.check.fixes).reduce((a, b) => a.filter((x) => b.includes(x))),
  fix: w.fix.name, fixId: w.fix.id, method: w.fix.method, quantity: w.quantity, units: w.quantity === 1 ? w.fix.unit : w.fix.units, price: w.price, cost: w.cost, priceNote: w.priceNote, sizeGuessed: w.sizeGuessed,
  why: w.why, year: w.year, pinned: w.pinned != null, doneOn: w.doneOn, doneNote: (w.barriers[0].choice as Extra).doneNote ?? "",
});

/** What 28 CFR 35.150(d) asks a transition plan to hold, and the sections beside it, against what is there. */
export function needs(d: Omit<PlanDocument, "needs">): Need[] {
  const s = d.settings, t = d.totals, need = (id: string, say: string, ref: string, ok: unknown, must: boolean, where: string): Need => ({ id, say, ref, ok: !!ok, must, where });
  return [
    need("walk", t.asked && t.answered === t.asked ? "Every question at every stop is answered." : `Finish the walk. ${t.asked - t.answered} of ${t.asked} questions are still open.`, "35.150(d)(3)(i)", t.asked && t.answered === t.asked, true, "/app"),
    need("close", d.close.length ? `Measure ${d.close.length} ${d.close.length === 1 ? "slope" : "slopes"} again with a digital level.` : "No slope is too close to call.", "35.150(d)(3)(i)", !d.close.length, true, "/app/barriers#close"),
    need("dates", d.dates.length ? `Find out when ${d.dates.length} ${d.dates.length === 1 ? "thing was" : "things were"} built or last changed.` : "Every date that matters is known.", "35.150(b)(2)", !d.dates.length, true, "/app/barriers#dates"),
    need("prices", t.unpriced ? `Get a price for ${t.unpriced} ${t.unpriced === 1 ? "job" : "jobs"}.` : "Every job has a price.", "Good practice", !t.unpriced, false, "/app/barriers"),
    need("sizes", t.guessed ? `Check the size of ${t.guessed} ${t.guessed === 1 ? "job" : "jobs"}. We used a usual size.` : "Every job has a size you checked.", "Good practice", !t.guessed, false, "/app/barriers"),
    need("schedule", d.never.length ? `${d.never.length} ${d.never.length === 1 ? "job does" : "jobs do"} not fit the yearly budget within 60 years. Raise the budget or choose a year.` : "Every job has a year, and each year has its steps.", "35.150(d)(3)(iii)", !d.never.length, true, "/app/plan#money"),
    need("official", s.official_name ? `${s.official_name} is responsible for the plan.` : "Name the official who is responsible for the plan.", "35.150(d)(3)(iv)", s.official_name && s.official_title, true, "/app/plan#people"),
    need("public", s.public_note ? "People had a chance to comment, and the plan says how." : d.comments.length ? "Write down how you asked the public to comment." : "Give people with disabilities, and groups that speak for them, a chance to comment. Share the draft, and write down how you asked.", "35.150(d)(1)", s.public_note, true, "/app/plan#public"),
    need("answers", d.comments.some((c) => !c.answer) ? `Answer ${d.comments.filter((c) => !c.answer).length} ${d.comments.filter((c) => !c.answer).length === 1 ? "comment" : "comments"}.` : "Every comment has an answer.", "Good practice", !d.comments.some((c) => !c.answer), false, "/app/plan#public"),
    need("inspect", s.inspect_at ? "The plan says where anyone can read it." : "Say where people can read a copy of the plan.", "35.150(d)(1)", s.inspect_at, true, "/app/plan#public"),
    ...(s.streets === "yes" ? [need("streets", s.streets_note ? "There is a section on curb ramps along your streets." : "Your town runs streets or sidewalks, so add a schedule for curb ramps where they cross curbs.", "35.150(d)(2)", s.streets_note, true, "/app/plan#streets")] : []),
    ...(s.staff_50 === "yes" ? [need("coordinator", s.coordinator && s.grievance ? "The ADA coordinator and the complaint steps are written down." : "Name an ADA coordinator and write down how to make a complaint. Towns with 50 or more employees need both.", "35.107", s.coordinator && s.grievance, true, "/app/plan#people")] : []),
    need("notice", s.notice ? "The public notice is written." : "Write the public notice of people's rights.", "35.106", s.notice, true, "/app/plan#people"),
  ];
}

export function buildPlan({ town, made, places, settings, prices, comments, adopted = null }: { town: string; made: string; places: PlacePlus[]; settings: Settings; prices: Prices; comments: Comment[]; adopted?: PlanDocument["adopted"] }): PlanDocument {
  const s = survey(places, prices, settings.add_percent), { years, never } = schedule(s.works, settings.start_year, settings.budget);
  const kept = (x: { place: PlaceIn; stop: { name: string }; finding: { say: string; note?: string; answer?: unknown; check: { ref: string; oldRef?: string } } }): Kept => ({ reading: (x.finding.answer as { id?: string } | undefined)?.id ?? "", place: x.place.name, stop: x.stop.name, say: x.finding.say, ref: x.finding.check.oldRef ? `${x.finding.check.ref}, 1991: ${x.finding.check.oldRef}` : x.finding.check.ref, note: x.finding.note ?? "" });
  const jobs = s.works.map(job), done = s.done.map(job), used = new Set([...jobs, ...done].map((j) => j.priceNote));
  const d: Omit<PlanDocument, "needs"> = {
    version: 1, town, made, settings, adopted,
    places: places.map((p) => {
      const all = p.stops.flatMap((x) => judgeStop(x.kind, x.answers, x.built)), mine = s.works.filter((w) => w.place.id === p.id);
      return { name: p.name, address: p.address, kind: placeKinds[p.kind].name, used: uses[p.used].name, asked: all.length, answered: all.filter((f) => f.state !== "open" && f.state !== "ask").length, barriers: mine.reduce((n, w) => n + w.barriers.length, 0), cost: mine.reduce((n, w) => n + (w.cost ?? 0), 0), unpriced: mine.filter((w) => w.cost == null).length };
    }),
    jobs, done, years: years.map((y) => ({ year: y.year, cost: y.cost, left: y.left, over: y.over, jobs: y.works.map((w) => w.key) })), never: never.map((w) => w.key),
    protected: s.protected.map(kept), dates: s.dates.map(kept), close: s.close.map(kept),
    other: s.otherWays.map((b) => ({ ...kept({ ...b }), note: b.choice.otherWay! })),
    totals: { barriers: s.works.reduce((n, w) => n + w.barriers.length, 0), cost: s.total, unpriced: s.unpriced, asked: s.asked, answered: s.answered, done: s.done.reduce((n, w) => n + w.barriers.length, 0), guessed: s.works.filter((w) => w.sizeGuessed).length },
    comments, priceSources: Object.values(priceSources).filter((p) => used.has(`${p.name}, ${p.year}`)).map((p) => ({ ...p })),
  };
  return { ...d, needs: needs(d) };
}
export const ready = (d: PlanDocument) => d.needs.every((n) => n.ok || !n.must);
export const ruleSources = sources;

export const noticeText = (town: string, coordinator: string) =>
  `${town} does not discriminate against people with disabilities in its services, programs or activities. It will make reasonable changes to its policies, and give help with communication, so that everyone can take part. To ask for help or a change, contact ${coordinator || "the ADA coordinator"}, if possible 48 hours before a meeting or event. There is no charge.`;
export const grievanceText = (coordinator: string) =>
  `Anyone who believes they were refused access because of a disability can complain. Write to ${coordinator || "the ADA coordinator"} within 60 days, with your name, how to reach you, and what happened, where and when. Someone will meet or call you within 15 days and answer in writing within 15 days after that. If you disagree, you can appeal to the governing board within 15 days of the answer. You can also complain to the U.S. Department of Justice at any time. Help with writing the complaint is free.`;
