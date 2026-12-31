import type { Metadata } from "next";
import Link from "next/link";
import { AddPlaces } from "@/client/places";
import { money } from "@/engine/numbers";
import { documentOf, placesOf } from "@/product/walk";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
export const metadata: Metadata = { title: "Places" };

export default async function Page() {
  const ws = await pageWorkspace(), d = documentOf(ws.data, ws.name), rows = placesOf(ws.data), can = standing(ws.id).canWrite, t = d.totals;
  const next = d.places.findIndex((p) => p.answered < p.asked);
  return (
    <>
      <h1>{ws.name}</h1>
      {rows.length === 0
        ? <div className="first"><p className="lead">Start with a list of the places the public uses. Then take your phone and a tape measure, and walk each one.</p><ol><li>List your places. We suggest the stops for each.</li><li>Answer the questions at each stop. Most need only a tape measure.</li><li>Check the fixes, prices and years.</li><li>Share the draft, answer comments, and adopt it.</li></ol></div>
        : <dl className="facts"><div><dt>Questions answered</dt><dd>{t.answered} of {t.asked}</dd></div><div><dt>Barriers to remove</dt><dd>{t.barriers}</dd></div><div><dt>Removed</dt><dd>{t.done}</dd></div><div><dt>Planning cost</dt><dd>{money(t.cost)}</dd></div></dl>}
      {rows.length > 0 && <p className="next">{next >= 0 ? <Link href={`/app/places/${rows[next].id}`} className="button">Go on walking: {rows[next].name}</Link> : <Link href="/app/plan" className="button">Every place is walked. Go to the plan</Link>}</p>}
      {rows.length > 0 && <ul className="places">{d.places.map((p, i) => <li key={rows[i].id}><Link href={`/app/places/${rows[i].id}`}><h2>{p.name}</h2><p>{p.kind}. {rows[i].used === 4 ? "Used every day" : `Used ${p.used.toLowerCase()}`}</p><span className="bar" aria-hidden="true"><i style={{ width: `${p.asked ? (p.answered / p.asked) * 100 : 0}%` }} /></span><p>{p.asked && p.answered === p.asked ? "Walked" : `${p.answered} of ${p.asked} answered`}{p.barriers > 0 && <em>{p.barriers} {p.barriers === 1 ? "barrier" : "barriers"}, {money(p.cost)}{p.unpriced > 0 && ` + ${p.unpriced} to price`}</em>}</p></Link></li>)}</ul>}
      {can && <AddPlaces open={rows.length === 0} />}
    </>
  );
}
