import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Help", description: "Measuring, working without a signal, prices, the public link and adopting the plan." };
const qa: [string, string, string][] = [
  ["Measuring", "What do I need?", "A tape measure for lengths, a digital level for slopes, and a pull scale for doors if you can borrow one. For a slope without a level, measure how far it goes up and how long it is."],
  ["Measuring", "How do I measure a door's clear width?", "Open the door to 90 degrees. Measure from the face of the door to the stop on the other side. It is less than the size of the door itself."],
  ["Measuring", "Can my phone measure slope?", "Yes, if it has a tilt sensor and your browser allows it. Lay it flat, read, turn it end for end in the same spot, and read again. If the result is too close to the limit, use a digital level."],
  ["Measuring", "Something does not exist here. What do I answer?", "Choose Does not apply here. If a whole stop does not exist, open Name, date and removal at the bottom of it and remove it."],
  ["On the walk", "What if there is no signal?", "Open the place before you go in, and keep the page open. Answers and photos wait in the phone and are sent when the signal is back. Don't use a private window for this."],
  ["On the walk", "Can two people walk the same place?", "Yes. Take different stops. If both answer the same question, the later answer counts, and the history shows both."],
  ["On the walk", "Are photos public?", "No. They are in your own PDF. The public link and its PDF leave them out, because they may show people."],
  ["On the walk", "Why does it ask a second question about older things?", "The 1991 Standards allowed some things only in certain cases, such as a higher switch where a wheelchair can pull up alongside. The answer decides whether the thing is protected or goes in the plan."],
  ["The plan", "Why is something marked as a date?", "It misses today's Standards but met the 1991 ones. If it was not changed on or after March 15, 2012 it may stay. Tell us which on the Barriers page."],
  ["The plan", "Are the costs right?", "They are rough. For one building they can be off by half. Enter the real size and a local quote for each big job."],
  ["The plan", "Can we move a program instead of building?", "Often, yes. The rule asks that people can use each program, not that every room is changed. Choose Handle it another way and write how. Check it with your town attorney."],
  ["The plan", "Who can adopt the plan?", "An owner of the workspace, when nothing the rule asks for is missing. The copy is kept as it was that day."],
  ["The plan", "Does our town need a plan?", "Towns with 50 or more employees need a written transition plan when they have to change buildings. Smaller towns must still give access to their programs, and a plan is a good way to show how."],
];
export default function Page() {
  return <div className="text help"><h1>Help</h1>{["Measuring", "On the walk", "The plan"].map((g) => <section key={g}><h2>{g}</h2>{qa.filter(([x]) => x === g).map(([, q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>)}<p>Not here? <Link href="/contact">Write to us</Link>.</p></div>;
}
