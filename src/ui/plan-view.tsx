import { sources } from "@/engine/checks";
import { money } from "@/engine/numbers";
import type { Job, Kept, PlanDocument } from "@/engine/plan";
import { sayDay } from "./mark";

export function Years({ d }: { d: PlanDocument }) {
  const top = Math.max(1, ...d.years.map((y) => Math.max(y.cost, y.cost + Math.max(0, y.left))));
  return (
    <ol className="years">{d.years.map((y) => <li key={y.year}>
      <b>{y.year}</b>
      <span className="year-bar" aria-hidden="true"><i className="room" style={{ width: `${((y.cost + Math.max(0, y.left)) / top) * 100}%` }} /><i className="cost" style={{ width: `${(y.cost / top) * 100}%` }} /></span>
      <span>{money(y.cost)} <small>{y.jobs.length} {y.jobs.length === 1 ? "job" : "jobs"}, {y.over ? `${money(-y.left)} over budget` : `${money(y.left)} left`}</small></span>
    </li>)}</ol>
  );
}
const List = ({ rows, notes }: { rows: Kept[]; notes?: boolean }) => <ul>{rows.map((k, i) => <li key={i}><b>{k.place}, {k.stop}:</b> {k.say} <small>({k.ref})</small>{notes && k.note && <> {k.note}</>}</li>)}</ul>;
export const costOf = (j: Job) => (j.cost == null ? "Needs a quote" : money(j.cost));

/** The plan as a page, for staff and for the public. The same words as the PDF. */
export function PlanView({ d }: { d: PlanDocument }) {
  const s = d.settings, t = d.totals, jobs = new Map(d.jobs.map((j) => [j.key, j]));
  return (
    <article className="plan">
      <header>
        <h1>ADA transition plan</h1>
        <p className="town">{d.town}</p>
        <p>{d.adopted ? `Adopted ${sayDay(d.adopted.on)} by ${d.adopted.by}.` : `Draft of ${sayDay(d.made)}. Not adopted yet.`}</p>
        <p>This plan lists what keeps people with disabilities out of the town&apos;s places and programs, how each thing will be fixed, when, and who is responsible.</p>
        <dl className="facts"><div><dt>Places</dt><dd>{d.places.length}</dd></div><div><dt>Barriers to remove</dt><dd>{t.barriers}</dd></div><div><dt>Already removed</dt><dd>{t.done}</dd></div><div><dt>Planning cost</dt><dd>{money(t.cost)}</dd></div></dl>
      </header>
      <section><h2>Who is responsible</h2><p>{s.official_name ? `${s.official_name}, ${s.official_title}. ${s.official_contact}` : "No official is named yet."}</p>{s.inspect_at && <p>Where to read this plan: {s.inspect_at}</p>}{s.alternate && <p>Other formats: {s.alternate}</p>}</section>
      <section><h2>When</h2>{d.years.length ? <><p>The dark part of each bar is the work of that year. The light part is budget left for later.</p><Years d={d} /></> : <p>There is no work to schedule.</p>}
        {d.years.filter((y) => y.jobs.length).map((y) => <div key={y.year}><h3>Steps in {y.year}</h3><ul>{y.jobs.map((k) => { const j = jobs.get(k)!; return <li key={k}>{j.place}, {j.stop}: {j.fix.toLowerCase()}. {costOf(j)}</li>; })}</ul></div>)}</section>
      <section><h2>Barriers and how they will be removed</h2>{d.jobs.length === 0 && <p>No barriers are open.</p>}
        {d.places.filter((p) => d.jobs.some((j) => j.place === p.name)).map((p) => <div key={p.name}><h3>{p.name}</h3>{p.address && <p>{p.address}</p>}<ul className="plan-jobs">{d.jobs.filter((j) => j.place === p.name).map((j) => <li key={j.key}><h4>{j.stop}: {j.fix.toLowerCase()}</h4>{j.problems.map((x, i) => <p key={i}>{x.say} <small>({x.ref})</small>{x.note && ` ${x.note}`}</p>)}<p>{j.method} {j.why}</p><p><b>{j.year ?? "No year yet"}, {costOf(j)}</b></p></li>)}</ul></div>)}</section>
      {d.done.length > 0 && <section><h2>Already removed</h2><ul>{d.done.map((j) => <li key={j.key}><b>{j.place}, {j.stop}:</b> {j.fix.toLowerCase()}, {sayDay(j.doneOn!)}. {j.doneNote}</li>)}</ul></section>}
      {d.other.length > 0 && <section><h2>Handled another way</h2><p>The rule lets a town give access by other means than building.</p><List rows={d.other} notes /></section>}
      {d.protected.length > 0 && <section><h2>Protected by the 1991 Standards</h2><p>These meet the older Standards and were not changed on or after March 15, 2012, so they may stay.</p><List rows={d.protected} /></section>}
      {d.dates.length > 0 && <section><h2>Date still needed</h2><p>These meet the older Standards. Whether they may stay depends on when they were last changed.</p><List rows={d.dates} /></section>}
      {d.close.length > 0 && <section><h2>To be measured again</h2><List rows={d.close} /></section>}
      {s.streets === "yes" && <section><h2>Curb ramps along streets</h2><p className="lines">{s.streets_note || "Not written yet."}</p></section>}
      <section><h2>How the public took part</h2><p className="lines">{s.public_note || "Not written yet."}</p>{d.comments.map((c, i) => <blockquote key={i}><p>{c.body}</p><footer>{c.name || "A resident"}, {sayDay(c.created_at)}{c.place && `, about ${c.place}`}</footer>{c.answer && <p><b>Answer:</b> {c.answer}</p>}</blockquote>)}</section>
      {s.notice && <section><h2>Public notice</h2><p className="lines">{s.notice}</p></section>}
      {(s.coordinator || s.grievance) && <section><h2>ADA coordinator and complaints</h2>{s.coordinator && <p>{s.coordinator}</p>}{s.grievance && <p className="lines">{s.grievance}</p>}</section>}
      <section><h2>Sources</h2><ul>{Object.values(sources).map((x) => <li key={x.url}><a href={x.url}>{x.name}</a></li>)}{d.priceSources.map((p) => <li key={p.url}><a href={p.url}>{p.name}, {p.year}</a>: {p.what}. Planning prices, not bids.</li>)}</ul></section>
    </article>
  );
}
