import type { Metadata } from "next";
import Link from "next/link";
import { Do, ShareLink } from "@/client/account-forms";
import { AdoptForm, AnswerForm, MoneyForm, PeopleForm, PublicForm, StreetsForm } from "@/client/plan-forms";
import { money } from "@/engine/numbers";
import { ready } from "@/engine/plan";
import { commentsOf, documentOf, draftOf, type PlanRow } from "@/product/walk";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";
import { standing } from "@/server/plans";
import { getShare } from "@/server/share";
import { Mark, sayDay } from "@/ui/mark";
import { Years } from "@/ui/plan-view";
export const metadata: Metadata = { title: "Plan" };

export default async function Page() {
  const ws = await pageWorkspace(), row = draftOf(ws.data), d = documentOf(ws.data, ws.name, row), can = standing(ws.id).canWrite, comments = commentsOf(ws.data).reverse();
  const old = ws.data.list<PlanRow>("plan", { desc: true }).filter((p) => p.adopted_at), open = d.needs.filter((n) => !n.ok), { document: _, ...plan } = row;
  return (
    <>
      <h1>Transition plan</h1>
      <p className="lead">{open.length ? `The draft needs ${open.filter((n) => n.must).length} more things the rule asks for${open.some((n) => !n.must) ? `, and ${open.filter((n) => !n.must).length} we advise` : ""}.` : "The draft has everything the rule asks for."}</p>
      <p className="row"><a className="button" href={`/api/plans/${row.id}/pdf`} download>Download the draft (PDF)</a><a className="button light" href={`/api/plans/${row.id}/sheet`} download>Work list (Excel)</a><Link href={`/app/plans/${row.id}`}>Read it here</Link></p>
      <ul className="needs">{d.needs.map((n) => <li key={n.id}><Mark state={n.ok ? "meets" : n.must ? "barrier" : "ask"} words={false} /><span>{n.ok ? n.say : <a href={n.where}>{n.say}</a>} <small>{n.ref}</small></span></li>)}</ul>

      <section id="money"><h2>Money and years</h2>
        {can && <MoneyForm key={`${plan.budget}${plan.start_year}${plan.add_percent}`} plan={plan as PlanRow} />}
        {d.years.length ? <><p>{money(d.totals.cost)} over {d.years.length} {d.years.length === 1 ? "year" : "years"}. The dark part of each bar is that year&apos;s work, and the light part is budget left for later. The most used places and the barriers that stop people come first.</p><Years d={d} /></> : <p>No barriers yet, so there is nothing to schedule.</p>}
        <p className="quiet-text">Planning prices are for a budget request, not a contract. In our own test they were off by about half for a single building. Enter sizes and local quotes for the big jobs. <Link href="/method">How we tested</Link></p>
      </section>
      <section id="people"><h2>People and notices</h2>{can ? <PeopleForm plan={plan as PlanRow} town={ws.name} /> : <p>{plan.official_name}</p>}</section>
      <section id="streets"><h2>Streets</h2>{can ? <StreetsForm plan={plan as PlanRow} /> : <p>{plan.streets_note}</p>}</section>
      <section id="public"><h2>The public</h2>
        <h3>Link to the draft</h3><p>Anyone with this link can read the draft and comment on it. Photos are left out. The link shows the draft as it is on that day.</p>
        <ShareLink kind="plan" id={row.id} link={getShare(ws, "plan", row.id)} />
        {can && <PublicForm plan={plan as PlanRow} />}
        <h3>Comments</h3>
        {comments.length === 0 && <p>No comments yet. Make a link and send it out.</p>}
        <ul className="comments">{comments.map((c) => <li key={c.id}><p>{c.body}</p><p className="quiet-text">{c.name || "A resident"}, {sayDay(dayOf(ws, c.created_at))}{c.place && `, about ${c.place}`}</p>{c.answer && <p><b>{c.answered_by}:</b> {c.answer}</p>}{can && <AnswerForm key={c.answer} id={c.id} answer={c.answer} />}{can && ws.role === "owner" && <Do path={`/api/comments/${c.id}`} method="DELETE" confirm="Delete this comment? The history keeps a copy.">Delete comment</Do>}</li>)}</ul>
      </section>
      <section id="adopt"><h2>Adopt the plan</h2><p>This keeps a copy exactly as it is now, with a name and a date. A new draft starts from it, so you can go on marking things as fixed.</p>
        {!can ? <p>Choose a plan in Town to make changes.</p> : ws.role !== "owner" ? <p>Only an owner of this workspace can adopt it.</p> : <AdoptForm today={today(ws)} name={plan.official_name} waits={ready(d) ? null : open.find((n) => n.must)!.say} />}
        <h3>Adopted plans</h3>{old.length ? <ul>{old.map((p) => <li key={p.id}><Link href={`/app/plans/${p.id}`}>Adopted {sayDay(p.adopted_on!)} by {p.adopted_by}</Link></li>)}</ul> : <p>None yet.</p>}
      </section>
    </>
  );
}
