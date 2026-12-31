import type { Metadata } from "next";
import { checks, sources } from "@/engine/checks";
import { fixes, priceSources } from "@/engine/fixes";
export const metadata: Metadata = { title: "Method", description: "Where the limits and prices come from, how we tested them against a consultant's survey, and what we get wrong." };
export default function Page() {
  return (
    <div className="text">
      <h1>Method, and what it gets wrong</h1>
      <p className="lead">We compared Clearwidth with a consultant&apos;s survey of a real town. The questions held up. The costs did not.</p>
      <h2>The test</h2>
      <p>In 2022 a consultant surveyed the public buildings of <a href={priceSources.eastham.url}>Eastham, Massachusetts</a> and published each finding with its cost. We wrote our questions using 4 of the places. Then we took 5 places that we had put aside, and scored them once.</p>
      <table><thead><tr><th scope="col">On the 5 places put aside</th><th scope="col">Clearwidth</th><th scope="col">The simple way</th></tr></thead><tbody>
        <tr><th scope="row">Findings our questions ask about</th><td>116 of 149 (78%)</td><td>15 of 149 (10%), with a ten-question list</td></tr>
        <tr><th scope="row">Same verdict where the survey gave a number</th><td>40 of 40</td><td>Not tested</td></tr>
        <tr><th scope="row">Average cost error for one place</th><td>56%</td><td>32%, using one flat average cost for every finding</td></tr>
        <tr><th scope="row">Total cost, against $183,950 in the survey</th><td>$133,055</td><td>$133,405</td></tr></tbody></table>
      <p><strong>Our cost estimates did worse than a flat average.</strong> The size of a job decides its cost, and the survey text often does not give one. So the plan marks every size we guessed, and asks for local quotes. Use the total to start a budget talk, not to sign a contract.</p>
      <h2>How far to trust the test</h2>
      <ul><li>It is one town and one consultant.</li><li>A survey lists only what is wrong. So the test shows that we find those things. It can't show how often we would call something a barrier that the consultant would not.</li><li>We turned the consultant&apos;s findings into answers ourselves. A town&apos;s own staff may measure less well.</li><li>Some of our planning prices come from the same plan, which helps our cost score. It still lost.</li><li>Some misses were Massachusetts rules that are stricter than the federal ones. We don&apos;t cover state rules.</li><li>After scoring we added questions for gaps the test showed, such as low hanging objects and faded paint. We have not scored again, so the 78% is from before that.</li></ul>
      <h2>Limits and sections</h2>
      <p>The {checks.length} questions come from the <a href={sources[2010].url}>{sources[2010].name}</a> and the <a href={sources[1991].url}>{sources[1991].name}</a>, read on December 31, 2026. The plan rules are in <a href="https://www.ada.gov/law-and-regs/regulations/title-ii-2010-regulations/">28 CFR Part 35</a>, sections 35.105 to 35.107, 35.133, 35.150 and 35.151. Each question shows its section.</p>
      <h2>Slope with a phone</h2>
      <p>One reading from a phone can be more than a degree off, which is the whole difference between a level landing and a failed one. So we ask for two readings with the phone turned end for end, which cancels that error. What is left is about 0.4 percent of slope, plus a twentieth of the slope itself. A result nearer to the limit than that is marked too close to call, and a digital level has to settle it. The error figures are from <a href="https://silvafennica.fi/article/1114">a published test of two phones</a>. The allowance for noise is ours.</p>
      <h2>Prices</h2>
      <p>{fixes.filter((f) => f.price != null).length} of {fixes.length} fixes have a planning price from one of four public plans. The rest say that they need a quote.</p>
      <ul>{Object.values(priceSources).map((p) => <li key={p.url}><a href={p.url}>{p.name}, {p.year}</a>: {p.what}</li>)}</ul>
      <h2>Order of the work</h2>
      <p>Each job gets points for how often the place is used (1 to 4) times how much the barrier hurts (1 to 3). Within that, getting in comes before counters and rooms, then restrooms, then the rest. Jobs of $500 or less go in the first year when they fit. You can set any year yourself.</p>
    </div>
  );
}
