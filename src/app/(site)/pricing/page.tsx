import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Do } from "@/client/account-forms";
export const metadata: Metadata = { title: "Pricing", description: `$${product.plans[0].monthly} a month for up to ${product.plans[0].limits.places} places, $${product.plans[1].monthly} for up to ${product.plans[1].limits.places}. ${product.trialDays}-day free trial.` };
export default function Page() {
  const [a, b] = product.plans, t = product.trial;
  return (
    <div className="pricing">
      <header><h1>Priced by the number of places</h1><p className="lead">A place is a building, a park, a lot or a stretch of sidewalk. Walk as many stops in each as you need.</p></header>
      <div className="ruler" role="table" aria-label="Plans">
        {[t, a, b].map((p) => <div key={p.id} role="row" className={p.id}><h2 role="rowheader">{p.name}</h2><p role="cell" className="amount">{p.monthly ? <><b>${p.monthly}</b> a month</> : <><b>$0</b> for {product.trialDays} days</>}</p><p role="cell"><b>{p.limits.places}</b> places</p><p role="cell"><b>{p.limits.members}</b> people</p><p role="cell"><b>{p.limits.storageMb / 1000}</b> GB of photos</p></div>)}
      </div>
      <p className="row"><Link href="/sign-up" className="button">Start free</Link><Do path="/api/sample" then="/app">Try the sample town</Do></p>
      <p>Every plan has all the questions, the PDF, the Excel work list, the public link and the history. No card is needed for the trial.</p>
      <section className="versus"><h2>What towns pay now</h2><table><thead><tr><th scope="col">Who</th><th scope="col">For</th><th scope="col">Price</th></tr></thead><tbody>
        <tr><th scope="row"><a href="https://www.southhadley.org/DocumentCenter/View/5872">South Hadley, Massachusetts, 2018</a></th><td>Consultant&apos;s estimate: town buildings, 4 schools, 3 recreation sites, sidewalks</td><td>$36,800</td></tr>
        <tr><th scope="row"><a href="https://bluedag.com/packages.html">BlueDAG, seen December 2026</a></th><td>Survey software for a small city, training and setup extra</td><td>from about $13,000 a year</td></tr>
        <tr><th scope="row">{product.name}, {a.name}</th><td>Up to {a.limits.places} places, and your own staff&apos;s time</td><td>${(a.monthly * 12).toLocaleString("en-US")} a year</td></tr></tbody></table>
        <p>These are not the same thing. A consultant walks the buildings for you and stands behind the result. BlueDAG covers more kinds of places. If you have pools, housing or a jail, you need more than us.</p></section>
      <section className="qa"><div><h2>Can we stop after the plan is adopted?</h2><p>Yes. Download everything and cancel. Most towns should keep a plan up to date while the work is done, and that is what the monthly price is for.</p></div><div><h2>What happens when the trial ends?</h2><p>You can still open and export everything. You choose a plan to make changes.</p></div><div><h2>More than {b.limits.places} places, or a purchase order?</h2><p><Link href="/contact">Write to us</Link> with the number of places and how your town pays.</p></div></section>
    </div>
  );
}
