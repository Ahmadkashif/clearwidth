"use client";
import { useState } from "react";
import { byId } from "@/engine/checks";
import { fixById } from "@/engine/fixes";
import { type Answer, type Built, judge } from "@/engine/judge";
import { money, sayInches } from "@/engine/numbers";
import { schedule, suggestFix, type Work } from "@/engine/work";
import { Mark } from "@/ui/mark";
import { Ask } from "./ask";

/** A tape measure with the limit painted on it. */
export function Tape({ value, min, max, to }: { value: number | null; min?: number; max?: number; to: number }) {
  const W = 960, x = (v: number) => 20 + (Math.min(v, to) / to) * (W - 40), limit = min ?? max!;
  return (
    <svg viewBox={`0 0 ${W} 132`} className="tape" role="img" aria-label={`Tape measure. The limit is ${sayInches(limit)}${value == null ? "" : `, and you measured ${sayInches(value)}`}.`}>
      <rect x="0" y="40" width={W} height="62" className="blade" />
      <rect x={min !== undefined ? x(min) : 0} y="40" width={min !== undefined ? W - x(min) : x(max!)} height="62" className="good" />
      {Array.from({ length: to + 1 }, (_, i) => <g key={i}><path d={`M${x(i)} 102V${i % 12 === 0 ? 70 : i % 6 === 0 ? 80 : 90}`} className="tick" />{i % 6 === 0 && i > 0 && i < to && <text x={x(i)} y="66" className={i % 12 === 0 ? "foot" : ""}>{i}</text>}</g>)}
      <path d={`M${x(limit)} 26V116`} className="limit" /><text x={x(limit)} y="20" className="limit-text">{limit} in</text>
      {value != null && <path d={`M${x(value)} 108L${x(value) - 11} 130H${x(value) + 11}Z`} className="pointer" />}
    </svg>
  );
}
const tries = [["door.width", "A door", 60], ["counter.height", "A counter", 60], ["restroom.mirror", "A mirror", 60]] as const;
export function TryStop() {
  const [n, setN] = useState(0), [a, setA] = useState<Record<string, Answer>>({ "door.width": { check: "door.width", value: 29.5 }, "counter.height": { check: "counter.height", value: 42 }, "restroom.mirror": { check: "restroom.mirror", value: 39 } });
  const [id, , to] = tries[n], c = byId.get(id)!, f = judge(c, new Map([[id, a[id]]]), "after"), fix = f.state === "barrier" ? fixById.get(suggestFix(f))! : null;
  return (
    <div className="try">
      <p className="tabs" role="group" aria-label="What to measure">{tries.map(([k, t], i) => <button key={k} type="button" aria-pressed={i === n} onClick={() => setN(i)}>{t}</button>)}</p>
      <div className="try-ask"><Ask key={id} check={c} value={a[id].value} live onAnswer={(v) => setA({ ...a, [id]: { check: id, value: v.value } })} /></div>
      <div className="try-out"><Tape value={a[id].value ?? null} min={c.min} max={c.max} to={to} />
        <div className="verdict" data-state={f.state} aria-live="polite"><Mark state={f.state} /><p className="says">{f.state === "meets" ? `${f.say} meets the rule.` : f.say}</p><p>{c.rule} <small>Section {c.ref}</small></p>{fix && <p><b>{fix.name}.</b> {fix.method} {fix.price == null ? "Needs a quote." : `About ${money(fix.price)}.`}</p>}</div>
      </div>
    </div>
  );
}
export type HomeJob = { key: string; place: string; stop: string; fix: string; cost: number | null; score: number };
export function BudgetDemo({ jobs, start }: { jobs: HomeJob[]; start: number }) {
  const [budget, setBudget] = useState(20000);
  const { years } = schedule(jobs.map((j) => ({ ...j, pinned: null, year: null }) as unknown as Work), start, budget), top = Math.max(...years.map((y) => y.cost), 1), of = new Map(jobs.map((j) => [j.key, j]));
  return (
    <div className="budget">
      <p className="slide"><label htmlFor="budget">What can the town spend each year?</label><output htmlFor="budget">{money(budget)}</output><input id="budget" type="range" min={5000} max={60000} step={2500} value={budget} onChange={(e) => setBudget(Number(e.target.value))} aria-valuetext={`${money(budget)} a year, ${years.length} years`} /></p>
      <p className="budget-say" aria-live="polite">Done by <b>{years.at(-1)?.year}</b></p>
      <ol>{years.slice(0, 6).map((y) => { const first = of.get(y.works.reduce<Work | undefined>((a, w) => (!a || (w.cost ?? 0) > (a.cost ?? 0) ? w : a), undefined)?.key ?? ""); return <li key={y.year}><b>{y.year}</b><i style={{ width: `${(y.cost / top) * 100}%` }} /><span>{y.works.length ? <>{money(y.cost)}. {first && `${first.fix}, ${first.place}`}{y.works.length > 1 && `, and ${y.works.length - 1} more`}</> : "Save for the next big job"}</span></li>; })}</ol>
      {years.length > 6 && <p>And {years.length - 6} more years.</p>}
    </div>
  );
}
export function AgeDemo() {
  const [built, setBuilt] = useState<Built>("before"), f = judge(byId.get("controls.high")!, new Map([["controls.high", { check: "controls.high", value: 53, unless: "yes" as const }]]), built);
  return (
    <div className="age">
      <p>A light switch is 53 inches up, and a wheelchair can pull up alongside. The limit is 48 today. In 1991 it was 54 from the side. When was it last changed?</p>
      <p className="tabs" role="group" aria-label="When was it last changed?">{([["before", "Before March 15, 2012"], ["unknown", "Nobody knows"], ["after", "On or after that day"]] as const).map(([v, t]) => <button key={v} type="button" aria-pressed={built === v} onClick={() => setBuilt(v)}>{t}</button>)}</p>
      <div className="verdict" data-state={f.state} aria-live="polite"><Mark state={f.state} /><p>{f.state === "protected" ? "It stays where it is, and the plan lists it as protected. Your town keeps the money." : f.state === "date" ? "The plan asks for the date before it is final. A permit or an invoice can settle it." : `${f.say} It goes on the work list.`}</p></div>
    </div>
  );
}
