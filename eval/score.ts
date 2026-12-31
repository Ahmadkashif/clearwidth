// Compares our questions, verdicts and planning prices with a consultant's published survey.
// node eval/score.ts eval/dev.json [eval/unseen.json]
// A finding is [stop, kind of stop, our question or null, what was measured or null when the survey gives no number, how many].
import { readFileSync } from "node:fs";
import { byId, type Kind } from "../src/engine/checks.ts";
import { judgeStop } from "../src/engine/judge.ts";
import { type PlaceIn, survey } from "../src/engine/work.ts";

type F = [string, Kind, string | null, number | string | null, number?];
type Set_ = { places: { name: string; total: number; findings: F[] }[] };
const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as Set_;
/** The simple way: a ten-question checklist of the things people think of first, chosen before the unseen half was opened. */
const TEN = ["parking.spaces", "parking.van", "parking.sign", "entrance.stepfree", "ramp.slope", "entrance.width", "restroom.turn", "restroom.bars", "restroom.knees", "counter.height"];
const dev = read(process.argv[2]);
const flat = dev.places.reduce((n, p) => n + p.total, 0) / dev.places.reduce((n, p) => n + p.findings.length, 0);

for (const file of process.argv.slice(2)) {
  const set = read(file), all = set.places.flatMap((p) => p.findings), asked = all.filter((f) => f[2]);
  for (const f of asked) if (!byId.has(f[2]!)) throw new Error(f[2]!);
  console.log(`\n${file}: ${all.length} findings in ${set.places.length} places`);
  console.log(`  our questions raise ${asked.length} of ${all.length} (${Math.round((asked.length / all.length) * 100)}%), ten questions raise ${all.filter((f) => TEN.includes(f[2]!)).length}`);
  let same = 0, given = 0, spared = 0, perhaps = 0, errOurs = 0, errFlat = 0; const missed: string[] = [];
  for (const p of set.places) {
    // One stop per place in the survey, and one per copy where the survey counts several.
    const place = (built: "after" | "before", older: "yes" | "no" = "no"): PlaceIn => {
      const stops = new Map<string, PlaceIn["stops"][number]>();
      for (const [name, kind, id, v, times = 1] of p.findings) if (id) for (let i = 0; i < times; i++) {
        const key = `${name} ${i}`, c = byId.get(id)!;
        if (!stops.has(key)) stops.set(key, { id: key, kind, name, built, answers: [] });
        const s = stops.get(key)!;
        const put = (check: string, x: number | string, unless: "yes" | "no" = "no") => { if (!s.answers.some((a) => a.check === check)) s.answers.push({ check, ...(typeof x === "string" ? { answer: x as "yes" | "no" } : { value: x }), unless }); };
        if (c.when) put(c.when.check, c.when.is ?? c.when.over! + 1, c.when.unless);
        if (id === "parking.spaces" || id === "parking.van") put("parking.total", 25);
        // No number in the survey, only that it failed: a value just past the limit.
        put(id, v ?? (c.max !== undefined ? c.max * 1.2 + 0.1 : c.min! * 0.8), c.oldIf ? older : "no");
      }
      return { id: p.name, name: p.name, used: 4, stops: [...stops.values()] };
    };
    const now = place("after"), s = survey([now]);
    for (const [name, kind, id, v] of p.findings) if (id && typeof v === "number") {
      given++;
      const f = judgeStop(kind, now.stops.find((x) => x.name === name)!.answers, "after").find((x) => x.check.id === id);
      if (f?.state === "barrier") same++; else missed.push(`${p.name}, ${name}: ${id} ${v} is "${f?.state}"`);
    }
    spared += survey([place("before")]).protected.length; perhaps += survey([place("before", "yes")]).protected.length;
    if (process.env.DETAIL) for (const w of s.works) console.log(`    ${w.stop.name}: ${w.fix.id} x${w.quantity} $${w.cost}`);
    const guess = flat * p.findings.length;
    errOurs += Math.abs(s.total - p.total) / p.total; errFlat += Math.abs(guess - p.total) / p.total;
    console.log(`  ${p.name.padEnd(28)} survey $${p.total}  ours $${s.total} (${s.unpriced} unpriced)  flat average $${Math.round(guess)}`);
  }
  const sum = set.places.reduce((n, p) => n + p.total, 0);
  console.log(`  mean error per place: ours ${Math.round((errOurs / set.places.length) * 100)}%, flat average ${Math.round((errFlat / set.places.length) * 100)}%. Survey total $${sum}`);
  console.log(`  same verdict on ${same} of ${given} findings that give a number. ${missed.join("; ")}`);
  console.log(`  ${spared} would be protected, and up to ${perhaps} depending on facts the survey does not give, if nothing changed since before March 15, 2012`);
  console.log(`  not asked: ${all.filter((f) => !f[2]).map((f) => f[3]).join("; ")}`);
}
