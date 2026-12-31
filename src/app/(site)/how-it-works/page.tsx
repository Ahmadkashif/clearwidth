import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { checks, kinds } from "@/engine/checks";
export const metadata: Metadata = { title: "How it works", description: "From a list of places to an adopted ADA transition plan, with what you need at each step." };
const steps: [string, string, string][] = [
  ["List the places", "Paste your buildings, parks, lots and sidewalks from a spreadsheet or type them. We guess the kind of each place and suggest its stops, from the parking lot to the restroom.", "You need: the town's list of property. The insurance schedule is a good one."],
  ["Walk each place", "Open a place on your phone. Each stop asks one question at a time, with how to measure it. Add a photo and a note. If the signal drops, answers wait in the phone and go when it comes back.", "You need: a tape measure, a digital level and a phone. A pull scale for doors is useful."],
  ["Settle the older things", "Some things miss today's Standards and met the 1991 ones. If they have not been changed since March 15, 2012 they may stay. We ask for the date only where it decides something.", "You need: building permits, or someone who remembers."],
  ["Check fixes and prices", "Each barrier has a usual fix and a planning price from a public plan. Choose another fix, enter the real size, and put in your own quotes. Or say how people will get the same service another way.", "You need: quotes for the big jobs. Planning prices are rough."],
  ["Set the budget", "Say what the town can spend in a year. The most used places and the worst barriers go first, small jobs go in the first year, and unspent money waits for the big jobs.", "You need: a yearly figure from the board, or a guess to show them."],
  ["Ask the public", "Send one link to the draft. People read it on a phone or with a screen reader, and comment without an account. You answer, and the plan prints both.", "You need: people with disabilities, and groups that speak for them, on your mailing list."],
  ["Adopt it and keep going", "A named official adopts the plan. That copy is kept word for word. Then mark things as fixed, with the new measurement, and the next draft is always up to date.", "You need: the official's name, and a place where anyone can read the plan."],
];
export default function Page() {
  return (
    <div className="how-page">
      <header><h1>From a list of places to an adopted plan</h1><p className="lead">One person can do it with a phone and a tape measure. It goes better with two, one to measure and one to type.</p></header>
      <ol className="steps">{steps.map(([t, b, n]) => <li key={t}><h2>{t}</h2><p>{b}</p><p className="need">{n}</p></li>)}</ol>
      <section><h2>What it asks about</h2><p>{checks.length} questions in all. A stop asks only those that apply to it.</p><ul className="asks">{Object.entries(kinds).map(([k, v]) => <li key={k}><details><summary>{v.name} <small>{checks.filter((c) => c.kind === k).length}</small></summary><ul>{checks.filter((c) => c.kind === k).map((c) => <li key={c.id}>{c.ask} <small>{c.ref}</small></li>)}</ul></details></li>)}</ul></section>
      <section><h2>What it does not cover</h2><p>Pools, showers, exercise machines, boat launches, golf, holding cells, housing, traffic signals and street crossings need a specialist. So do state building codes, which can be stricter than the federal Standards. If you have those, say so in the plan and get help for that part.</p><p className="row"><Do path="/api/sample" then="/app">Try the sample town</Do><Link href="/sign-up" className="button light">Create account</Link></p></section>
    </div>
  );
}
