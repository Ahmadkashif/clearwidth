import type { Metadata } from "next";
import Link from "next/link";
import { DateStop, JobActions, Undo } from "@/client/job";
import { money } from "@/engine/numbers";
import type { Kept } from "@/engine/plan";
import { survey } from "@/engine/work";
import { documentOf, loadPlaces } from "@/product/walk";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";
import { standing } from "@/server/plans";
import { Mark, sayDay } from "@/ui/mark";
import { costOf } from "@/ui/plan-view";
export const metadata: Metadata = { title: "Barriers" };

export default async function Page() {
  const ws = await pageWorkspace(), day = today(ws), d = documentOf(ws.data, ws.name), read = !standing(ws.id).canWrite, places = loadPlaces(ws.data), idOf = new Map(places.map((p) => [p.name, p.id])), dates = survey(places).dates;
  const stops = [...new Map(dates.map((x) => [x.stop.id, x])).values()];
  const list = (rows: Kept[]) => <ul className="kept">{rows.map((k, i) => <li key={i}><b>{k.place}, {k.stop}</b><p>{k.say} <small>({k.ref})</small></p>{k.note && <p>{k.note}</p>}</li>)}</ul>;
  const nothing = !d.jobs.length && !d.done.length && !d.other.length && !d.dates.length && !d.close.length && !d.protected.length;
  return (
    <>
      <h1>Barriers</h1>
      {nothing ? <p>{d.totals.asked ? "Nothing found yet." : "You have no places yet."} Barriers appear here as you walk. <Link href="/app">Go to your places</Link></p>
        : <p className="lead">{d.jobs.length} {d.jobs.length === 1 ? "job" : "jobs"} to do, {money(d.totals.cost)}{d.totals.unpriced > 0 && `, and ${d.totals.unpriced} without a price`}. {d.totals.guessed > 0 && `${d.totals.guessed} use a usual size, so enter the real one before you trust the cost.`}</p>}
      {(d.dates.length > 0 || d.close.length > 0 || d.protected.length > 0 || d.done.length > 0) && <p className="jump">Also here: {[["dates", "Dates needed", d.dates], ["close", "Measure again", d.close], ["other", "Handled another way", d.other], ["done", "Removed", d.done], ["protected", "Protected", d.protected]].filter(([, , l]) => (l as unknown[]).length).map(([id, t, l]) => <a key={id as string} href={`#${id}`}>{t as string} ({(l as unknown[]).length})</a>)}</p>}
      {d.places.filter((p) => d.jobs.some((j) => j.place === p.name)).map((p) => <section key={p.name}><h2><Link href={`/app/places/${idOf.get(p.name)}`}>{p.name}</Link></h2><ul className="jobs">{d.jobs.filter((j) => j.place === p.name).map((j) => <li key={j.key}>
        <div className="job-head"><h3>{j.stop}: {j.fix.toLowerCase()}</h3><p className="cost">{costOf(j)}<small>{j.year ? `${j.pinned ? "Set for" : "Planned for"} ${j.year}` : "No year yet"}</small></p></div>
        <div className="job-body"><div><ul className="problems">{j.problems.map((x) => <li key={x.question}><Mark state="barrier" words={false} /><span>{x.say} <small>({x.ref})</small>{x.note && <em>{x.note}</em>}</span></li>)}</ul>
          <p>{j.method}</p><p className="quiet-text">{j.why}{j.price != null && ` ${j.quantity} ${j.units} at ${money(j.price)}. ${j.priceNote}.`}{j.sizeGuessed && " The size is a guess."}</p></div>
          {j.problems.find((x) => x.photo) && <img src={`/api/files/${j.problems.find((x) => x.photo)!.photo}`} alt={`${j.stop} at ${j.place}`} loading="lazy" />}</div>
        <JobActions job={j} readOnly={read} today={day} />
      </li>)}</ul></section>)}
      {d.dates.length > 0 && <section id="dates"><h2>Dates needed</h2><p>These miss the 2010 Standards and meet the 1991 ones. If nothing there was built or changed on or after March 15, 2012, they may stay. Permits and invoices are good places to look.</p>
        <ul className="kept">{stops.map((s) => <li key={s.stop.id}><b>{s.place.name}, {s.stop.name}</b>{dates.filter((x) => x.stop.id === s.stop.id).map((x) => <p key={x.finding.check.id}>{x.finding.say} <small>({x.finding.check.ref})</small></p>)}{!read && <DateStop stop={s.stop.id} name={`${s.place.name}, ${s.stop.name}`} />}</li>)}</ul></section>}
      {d.close.length > 0 && <section id="close"><h2>Measure again</h2><p>These slopes are too near the limit for the tool that was used.</p>{list(d.close)}</section>}
      {d.other.length > 0 && <section id="other"><h2>Handled another way</h2><ul className="kept">{d.other.map((k, i) => <li key={i}><b>{k.place}, {k.stop}</b><p>{k.say} <small>({k.ref})</small></p><p>{k.note}</p>{!read && <Undo readings={[k.reading]} what="other">Put it back on the list</Undo>}</li>)}</ul></section>}
      {d.done.length > 0 && <section id="done"><h2>Removed</h2><ul className="kept">{d.done.map((j) => <li key={j.key}><b>{j.place}, {j.stop}: {j.fix.toLowerCase()}</b><p>{sayDay(j.doneOn!)}. {j.doneNote}</p>{!read && <Undo readings={j.problems.map((p) => p.reading)} what="done">Not fixed after all</Undo>}</li>)}</ul></section>}
      {d.protected.length > 0 && <section id="protected"><h2>Protected by the 1991 Standards</h2><p>They may stay as they are. If they are ever changed, the newer rule applies.</p>{list(d.protected)}</section>}
    </>
  );
}
