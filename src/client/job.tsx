"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fixById } from "@/engine/fixes";
import { money } from "@/engine/numbers";
import type { Job } from "@/engine/plan";
import { Pick } from "./fields";
import { Field, Form } from "./form";
import { send } from "./send";

const num = (t: string) => { if (!t.trim()) return null; const n = Number(t.replace(/[$,\s]/g, "")); if (!Number.isFinite(n)) throw new Error(`We can't read "${t}" as a number.`); return n; };
/** One piece of work, and what the town decides about it. */
export function JobActions({ job, readOnly }: { job: Job; readOnly: boolean }) {
  const [open, setOpen] = useState<"" | "change" | "done" | "other">(""), [fix, setFix] = useState(job.fixId), router = useRouter();
  if (readOnly) return null;
  const own = job.problems.filter((p) => p.own).map((p) => p.reading), all = job.problems.map((p) => p.reading), f = fixById.get(fix)!, same = fix === job.fixId;
  const save = async (readings: string[], change: object) => { await send("/api/decide", { readings, change }); setOpen(""); router.refresh(); };
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return (
    <div className="job-actions">
      <p className="row">{([["change", "Change fix, size or year"], ["done", "It is fixed"], ["other", "Handle it another way"]] as const).map(([k, t]) => <button key={k} type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? "" : k)}>{t}</button>)}</p>
      {open === "change" && <Form button="Save changes" action={async (v) => { await save(own, { fix, quantity: num(v.quantity), price: num(v.price), year: num(v.year) }); }}>
        {(job.options.length > 1 || !job.options.includes(job.fixId)) && <Pick label="Fix" value={fix} onChange={(e) => setFix(e.target.value)} options={[...new Set([...job.options, job.fixId])].map((o) => [o, fixById.get(o)!.name])} hint={f.method} />}
        <Field key={`q${fix}`} label={f.unit === "each" ? "How many" : `How many ${f.units}`} name="quantity" required={false} inputMode="decimal" defaultValue={same && !job.sizeGuessed ? String(job.quantity) : ""} placeholder={String(f.quantity)} hint={f.guess ? "Measure it. The usual size is only a guess." : undefined} />
        <Field key={`p${fix}`} label={`Your price for ${f.unit === "each" ? "each one" : `one ${f.unit}`}`} name="price" required={false} inputMode="decimal" defaultValue={same && job.priceNote === "Your price for this job" ? String(job.price) : ""} placeholder={f.price == null ? "Ask for a quote" : money(f.price)} hint="Leave empty to use your price list." />
        <Field label="Year" name="year" required={false} inputMode="numeric" defaultValue={job.pinned && job.year ? String(job.year) : ""} placeholder={job.year ? `${job.year}, from the budget` : "From the budget"} hint="Leave empty and the budget decides." />
      </Form>}
      {open === "done" && <Form button="Mark as fixed" action={async (v) => { await save(all, { done_on: v.on, done_note: v.note || null }); }}>
        <Field label="Day it was done" name="on" type="date" defaultValue={today.toISOString().slice(0, 10)} />
        <Field label="What was done" name="note" required={false} maxLength={500} placeholder="Measured again: 34 inches" hint="Write the new measurement. It goes in the plan." />
      </Form>}
      {open === "other" && <Form button="Save" action={async (v) => { await save(own, { other_way: v.how }); }}>
        <Field label="How will people get the same service?" name="how" maxLength={500} placeholder="Meetings move to the library when someone asks" hint="The rule allows this when it gives people real access. It is listed in the plan, and leaves the cost list." />
      </Form>}
    </div>
  );
}
export function Undo({ readings, what, children }: { readings: string[]; what: "done" | "other"; children: string }) {
  const router = useRouter(), [error, setError] = useState("");
  return <><button type="button" onClick={async () => { try { await send("/api/decide", { readings, change: what === "done" ? { done_on: null, done_note: null } : { other_way: null } }); router.refresh(); } catch (e) { setError((e as Error).message); } }}>{children}</button><span role="alert">{error}</span></>;
}
export function DateStop({ stop, name }: { stop: string; name: string }) {
  const router = useRouter(), [error, setError] = useState("");
  const set = async (built: string) => { try { await send(`/api/stops/${stop}`, { built }, "PATCH"); router.refresh(); } catch (e) { setError((e as Error).message); } };
  return <span className="row" role="group" aria-label={`When was ${name} last built or changed?`}><button type="button" onClick={() => set("before")}>Before March 15, 2012</button><button type="button" onClick={() => set("after")}>On or after</button><span role="alert">{error}</span></span>;
}
export function PriceForm({ fix, name, unit, usual, price, source }: { fix: string; name: string; unit: string; usual: number | null; price: number | null; source: string }) {
  const router = useRouter();
  return (
    <Form button="Save" className="price" action={async (v) => { const p = num(v.price); await send("/api/prices", { fix, price: p, source: v.source }, "PUT"); router.refresh(); return p === null ? "Back to the planning price." : "Saved."; }}>
      <Field label={`Your price for ${name.toLowerCase()}, ${unit}`} name="price" required={false} inputMode="decimal" defaultValue={price == null ? "" : String(price)} placeholder={usual == null ? "None" : String(usual)} />
      <Field label={`Where the price for ${name.toLowerCase()} is from`} name="source" required={false} defaultValue={source} maxLength={120} placeholder="Quote from" />
    </Form>
  );
}
