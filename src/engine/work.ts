import type { Kind } from "./checks.ts";
import { fixById, fixes, type Fix, priceSources, stage } from "./fixes.ts";
import { type Answer, type Built, type Finding, judgeStop } from "./judge.ts";
import { type Use, uses } from "./places.ts";

/** What a person decided about one barrier. Everything is optional: without it the usual fix is suggested. */
export type Choice = { fix?: string | null; quantity?: number | null; price?: number | null; year?: number | null; doneOn?: string | null; otherWay?: string | null };
export type StopIn = { id: string; kind: Kind; name: string; built: Built; answers: (Answer & Choice)[] };
export type PlaceIn = { id: string; name: string; used: Use; stops: StopIn[] };
export type Prices = Record<string, number>;

export type Barrier = { place: PlaceIn; stop: StopIn; finding: Finding; fix: Fix; choice: Choice };
/** One piece of work: a fix at a stop, and every barrier it removes. */
export type Work = {
  key: string; place: PlaceIn; stop: StopIn; fix: Fix; barriers: Barrier[];
  quantity: number; price: number | null; cost: number | null;
  priceNote: string; sizeGuessed: boolean;
  score: number; why: string;
  pinned: number | null; year: number | null; doneOn: string | null;
};
export type Survey = {
  barriers: Barrier[]; works: Work[]; done: Work[];
  /** Handled by moving the program, not by building. */
  otherWays: Barrier[];
  protected: Item[]; dates: Item[]; close: Item[];
  asked: number; answered: number; total: number; unpriced: number;
};
export type Item = { place: PlaceIn; stop: StopIn; finding: Finding };

export const suggestFix = (f: Finding): string => {
  const v = f.answer?.value;
  return f.check.pick && typeof v === "number" ? f.check.pick(v) : f.check.fixes[0];
};
const hurts = { 3: "can stop or hurt someone", 2: "means asking for help", 1: "makes it harder than it should be" } as const;

export function survey(places: PlaceIn[], prices: Prices = {}, addPercent = 0): Survey {
  const s: Survey = { barriers: [], works: [], done: [], otherWays: [], protected: [], dates: [], close: [], asked: 0, answered: 0, total: 0, unpriced: 0 };
  for (const place of places) for (const stop of place.stops) {
    const here: Barrier[] = [];
    for (const finding of judgeStop(stop.kind, stop.answers, stop.built)) {
      s.asked++;
      if (finding.state !== "open" && finding.state !== "ask") s.answered++;
      if (finding.state === "protected") s.protected.push({ place, stop, finding });
      else if (finding.state === "date") s.dates.push({ place, stop, finding });
      else if (finding.state === "close") s.close.push({ place, stop, finding });
      if (finding.state !== "barrier") continue;
      const choice: Choice = finding.answer as Answer & Choice;
      const fix = fixById.get(choice.fix ?? "") ?? fixById.get(suggestFix(finding))!;
      here.push({ place, stop, finding, fix, choice });
    }
    for (const b of here) (b.choice.otherWay ? s.otherWays : s.barriers).push(b);
    const live = here.filter((b) => !b.choice.otherWay);
    // A bigger job at the same stop makes a smaller one needless. Only what is still to do can cover it.
    const big = live.filter((b) => !b.choice.doneOn && b.fix.covers?.length);
    const groups = new Map<string, Barrier[]>();
    /** Follows the chain: new handrails cover the rail ends, and a new ramp covers the handrails. */
    const top = (b: Barrier): Barrier => {
      const seen = new Set([b.fix.id]);
      for (let at = b; ;) {
        const by = big.find((x) => !seen.has(x.fix.id) && x.fix.covers!.includes(at.fix.id));
        if (!by) return at;
        seen.add(by.fix.id); at = by;
      }
    };
    for (const b of live) {
      const key = `${stop.id}:${(b.choice.doneOn ? b : top(b)).fix.id}${b.choice.doneOn ? `:${b.choice.doneOn}` : ""}`;
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    for (const [key, barriers] of groups) {
      const lead = barriers.find((b) => key.split(":").includes(b.fix.id))!, fix = lead.fix, same = barriers.filter((b) => b.fix.id === fix.id);
      const given = same.map((b) => b.choice.quantity).filter((q) => q != null);
      const usual = Math.max(fix.quantity, ...same.map((b) => (fix.units.startsWith("space") && b.finding.need ? b.finding.need - (b.finding.answer?.value ?? 0) : 0)));
      const quantity = given.length ? Math.max(...given) : usual;
      const own = same.map((b) => b.choice.price).find((p) => p != null), listed = prices[fix.id];
      const base = own ?? listed ?? fix.price;
      const price = base == null ? null : own != null ? own : base * (1 + addPercent / 100);
      const weight = Math.max(...barriers.map((b) => b.finding.check.weight)) as 1 | 2 | 3;
      const w: Work = {
        key, place, stop, fix, barriers, quantity, price, cost: price == null ? null : Math.round(price * quantity),
        priceNote: own != null ? "Your price for this job" : listed != null ? "From your price list" : fix.from ? `${priceSources[fix.from].name}, ${priceSources[fix.from].year}` : "Needs a quote",
        sizeGuessed: !!fix.guess && !given.length,
        score: place.used * weight * 10 - stage(stop.kind),
        why: `${uses[place.used].name === "Every day" ? "Used every day" : uses[place.used].say.replace(/^u/, "U")}, and it ${hurts[weight]}.`,
        pinned: same.map((b) => b.choice.year).find((y) => y != null) ?? null, year: null, doneOn: lead.choice.doneOn ?? null,
      };
      (w.doneOn ? s.done : s.works).push(w);
    }
  }
  s.works.sort((a, b) => b.score - a.score || (a.cost ?? 1e9) - (b.cost ?? 1e9) || a.key.localeCompare(b.key));
  s.total = s.works.reduce((n, w) => n + (w.cost ?? 0), 0);
  s.unpriced = s.works.filter((w) => w.cost == null).length;
  return s;
}

export type Year = { year: number; works: Work[]; cost: number; savedBefore: number; left: number; over: boolean };
export const QUICK = 500;
/**
 * Puts each piece of work in the first year its cost fits, most needed first. Money not spent is kept for the next year.
 * Work of $500 or less that fits goes in the first year: staff can do it while the big jobs wait.
 */
export function schedule(works: Work[], start: number, budget: number): { years: Year[]; never: Work[] } {
  const spent = new Map<number, number>(), never: Work[] = [], HORIZON = 60;
  const through = (y: number) => [...spent].reduce((n, [k, v]) => n + (k <= y ? v : 0), 0);
  const last = () => Math.max(start, ...spent.keys());
  const put = (w: Work, y: number) => { w.year = y; spent.set(y, (spent.get(y) ?? 0) + (w.cost ?? 0)); };
  for (const w of works) if (w.pinned != null) put(w, Math.max(start, w.pinned));
  const rest = works.filter((w) => w.pinned == null);
  const fits = (cost: number, y: number) => {
    for (let k = y, end = Math.max(y, last()); k <= end; k++) if (through(k) + cost > budget * (k - start + 1) + 0.5) return false;
    return true;
  };
  const quick = rest.filter((w) => w.cost != null && w.cost <= QUICK), big = rest.filter((w) => !quick.includes(w));
  for (const w of [...quick, ...big]) {
    let y = start;
    while (y < start + HORIZON && !fits(w.cost ?? 0, y)) y++;
    if (y >= start + HORIZON) { w.year = null; never.push(w); } else put(w, y);
  }
  const placed = works.filter((w) => w.year != null), years: Year[] = [];
  if (!placed.length) return { years, never };
  let kept = 0;
  for (let y = start; y <= Math.max(...placed.map((w) => w.year!)); y++) {
    const here = placed.filter((w) => w.year === y).sort((a, b) => b.score - a.score || (a.cost ?? 1e9) - (b.cost ?? 1e9)), cost = here.reduce((n, w) => n + (w.cost ?? 0), 0);
    const left = kept + budget - cost;
    years.push({ year: y, works: here, cost, savedBefore: kept, left, over: left < -0.5 });
    kept = left;
  }
  return { years, never };
}
export { fixes };
