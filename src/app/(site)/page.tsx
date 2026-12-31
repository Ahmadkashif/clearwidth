import Link from "next/link";
import { product } from "@config";
import { Do } from "@/client/account-forms";
import { AgeDemo, BudgetDemo, TryStop } from "@/client/home";
import { RampScene } from "@/client/scene";
import { sampleWork } from "@/product/sample";
import { nextYear } from "@/product/walk";

const asks = [
  ["The barriers in your places", "35.150(d)(3)(i)", "Every answer that misses the Standards, with its measurement, section and photo."],
  ["How each one will be removed", "35.150(d)(3)(ii)", "A fix for each, which you can change, with a size and a price."],
  ["A schedule, with steps for each year", "35.150(d)(3)(iii)", "Years worked out from your budget. The most used places come first."],
  ["The official responsible", "35.150(d)(3)(iv)", "A named person adopts the plan, and that copy never changes."],
  ["A chance for the public to comment", "35.150(d)(1)", "One link to the draft. Comments and your answers are printed in the plan."],
];
export default function Home() {
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-words">
          <h1>Walk the town with a tape measure. Come back with its ADA plan.</h1>
          <p>Clearwidth asks one question at each door, ramp and counter, checks your answer against the federal Standards, and writes the transition plan that towns with 50 or more employees need.</p>
          <div className="row"><Do path="/api/sample" then="/app">Try the sample town</Do><Link href="/sign-up" className="button light">Create account</Link></div>
        </div>
        <RampScene />
      </section>
      <section className="measure"><h2>You measure. The rule is already there.</h2><p>Type what the tape says, the way you say it: 29 1/2, or 2&apos; 5&quot;. Try a number.</p><TryStop /></section>
      <section className="money"><div><h2>A budget turns the list into years</h2><p>This is the sample town&apos;s work. Move the budget and the years change, as they do in the plan.</p></div><BudgetDemo jobs={sampleWork()} start={nextYear()} /></section>
      <section className="older"><div><h2>Not every miss is a barrier</h2><p>Things that met the 1991 Standards and have not been changed since March 15, 2012 may stay. A plan that leaves this out can have the town paying for work it does not owe.</p></div><AgeDemo /></section>
      <section className="law"><h2>What the rule asks for, and where it comes from</h2><table><thead><tr><th scope="col">The plan must have</th><th scope="col">In Clearwidth</th></tr></thead><tbody>{asks.map(([a, ref, b]) => <tr key={ref}><th scope="row">{a}<small>28 CFR {ref}</small></th><td>{b}</td></tr>)}</tbody></table><p>There is also a section for curb ramps along your streets, the public notice, and the complaint steps. <Link href="/how-it-works">See the whole job</Link></p></section>
      <section className="cost"><p className="big-say">${product.plans[0].monthly} a month for a town with up to {product.plans[0].limits.places} places.</p><p>South Hadley, Massachusetts was quoted $36,800 in 2018 for a consultant to survey its buildings, schools, parks and sidewalks. A consultant brings years of practice. Clearwidth brings the questions, the limits and the paperwork, and your own staff do the walking.</p><p className="row"><Link href="/pricing" className="button">See pricing</Link><Link href="/method">What it gets wrong</Link></p></section>
    </div>
  );
}
