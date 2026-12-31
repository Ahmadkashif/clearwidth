"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { grievanceText, noticeText } from "@/engine/plan";
import type { PlanRow } from "@/product/walk";
import { Area, Pick } from "./fields";
import { Field, Form } from "./form";
import { send } from "./send";

const patch = (v: object) => send("/api/plan", v, "PATCH"), whole = (t: string, what: string) => { const n = Number(t.replace(/[$,%\s]/g, "")); if (!t.trim() || !Number.isInteger(n)) throw new Error(`${what}: write a whole number.`); return n; };
export function MoneyForm({ plan }: { plan: PlanRow }) {
  const router = useRouter();
  return (
    <Form button="Work out the years" className="across" action={async (v) => { await patch({ budget: whole(v.budget, "Yearly budget"), start_year: whole(v.start, "First year"), add_percent: whole(v.add || "0", "Add") }); router.refresh(); return "Saved. The years below are new."; }}>
      <Field label="Yearly budget, in dollars" name="budget" inputMode="numeric" defaultValue={plan.budget.toLocaleString("en-US")} />
      <Field label="First year" name="start" inputMode="numeric" defaultValue={plan.start_year} />
      <Field label="Add for design and price rises, in percent" name="add" inputMode="numeric" defaultValue={plan.add_percent} hint="Added to planning prices and your price list, not to prices you set for one job." />
    </Form>
  );
}
const yesno = [["yes", "Yes"], ["no", "No"]] as const;
export function PeopleForm({ plan, town }: { plan: PlanRow; town: string }) {
  const router = useRouter(), [who, setWho] = useState(plan.coordinator), [grievance, setGrievance] = useState(plan.grievance), [notice, setNotice] = useState(plan.notice), [big, setBig] = useState(plan.staff_50);
  return (
    <Form button="Save" action={async (v) => { await patch({ official_name: v.name, official_title: v.title, official_contact: v.contact, staff_50: big, coordinator: who, grievance, notice }); router.refresh(); return "Saved."; }}>
      <Field label="Official responsible for the plan" name="name" required={false} defaultValue={plan.official_name} maxLength={100} />
      <Field label="Title" name="title" required={false} defaultValue={plan.official_title} maxLength={100} />
      <Field label="Phone or email to print" name="contact" required={false} defaultValue={plan.official_contact} maxLength={200} />
      <Pick label="Does the town have 50 or more employees?" hint="Count everyone the town employs, part-time staff too." value={big} onChange={(e) => setBig(e.target.value)} options={yesno} />
      <Field label="ADA coordinator" name="coordinator" required={false} value={who} onChange={(e) => setWho(e.target.value)} maxLength={300} hint="Name, office and how to reach them. Needed with 50 or more employees." />
      <Area label="Complaint steps" value={grievance} onChange={(e) => setGrievance(e.target.value)} maxLength={3000} />
      <p><button type="button" onClick={() => setGrievance(grievanceText(who))}>Start from our wording</button></p>
      <Area label="Public notice" value={notice} onChange={(e) => setNotice(e.target.value)} maxLength={3000} />
      <p><button type="button" onClick={() => setNotice(noticeText(town, who))}>Start from our wording for the notice</button> <small>Read both with your town attorney.</small></p>
    </Form>
  );
}
export function StreetsForm({ plan }: { plan: PlanRow }) {
  const router = useRouter(), [has, setHas] = useState(plan.streets);
  return (
    <Form button="Save" action={async (v) => { await patch({ streets: has, ...(has === "yes" ? { streets_note: v.note } : {}) }); router.refresh(); return "Saved."; }}>
      <Pick label="Is the town in charge of streets, roads or sidewalks?" value={has} onChange={(e) => setHas(e.target.value)} options={yesno} />
      {has === "yes" && <Area label="Curb ramps along your streets" name="note" defaultValue={plan.streets_note} maxLength={3000} hint="How many corners, how many have ramps, how many you build a year, and which come first. The rule puts streets near government offices, transport, shops and workplaces first." />}
    </Form>
  );
}
export function PublicForm({ plan }: { plan: PlanRow }) {
  const router = useRouter();
  return (
    <Form button="Save" action={async (v) => { await patch({ public_note: v.note, inspect_at: v.where, alternate: v.formats, comments_until: v.until || null }); router.refresh(); return "Saved."; }}>
      <Field label="Take comments until" name="until" type="date" required={false} defaultValue={plan.comments_until ?? ""} />
      <Area label="How you asked the public" name="note" defaultValue={plan.public_note} maxLength={3000} hint="Who you wrote to, where the draft was, and any meeting. Include people with disabilities and groups that speak for them." />
      <Field label="Where anyone can read the plan" name="where" required={false} defaultValue={plan.inspect_at} maxLength={500} placeholder="Town clerk's office, weekdays 9 to 4" />
      <Field label="Other formats" name="formats" required={false} defaultValue={plan.alternate} maxLength={500} placeholder="Large print and audio on request" />
    </Form>
  );
}
export function AnswerForm({ id, answer }: { id: string; answer: string | null }) {
  const router = useRouter(), [open, setOpen] = useState(!answer);
  if (!open) return <button type="button" onClick={() => setOpen(true)}>Change the answer</button>;
  return <Form button="Save answer" action={async (v) => { await send(`/api/comments/${id}`, { answer: v.answer }, "PATCH"); setOpen(false); router.refresh(); }}><Area label="Your answer" name="answer" rows={3} required defaultValue={answer ?? ""} maxLength={3000} hint="It is printed in the plan." /></Form>;
}
export function AdoptForm({ name, waits }: { name: string; waits: string | null }) {
  const router = useRouter(), [today, setToday] = useState("");
  // The day where the person is, not where the server is.
  useEffect(() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); setToday(d.toISOString().slice(0, 10)); }, []);
  if (waits) return <p>Not yet. {waits}</p>;
  return (
    <Form button="Adopt this plan" action={async (v) => { const { id } = await send<{ id: string }>("/api/plan/adopt", { name: v.name, on: v.on, sure: v.sure === "yes" }); router.push(`/app/plans/${id}`); }}>
      <Field label="Full name of the person who adopts it" name="name" defaultValue={name} maxLength={100} autoComplete="name" />
      <Field key={today} label="Day it was adopted" name="on" type="date" defaultValue={today} />
      <p className="tick"><input id="adopt-sure" type="checkbox" name="sure" value="yes" required /><label htmlFor="adopt-sure">I have read the plan and the town accepts it.</label></p>
    </Form>
  );
}
export function CommentForm({ token, places }: { token: string; places: string[] }) {
  return (
    <Form button="Send comment" action={async (v, f) => { await send(`/api/shared/${token}`, v); f.reset(); return "Thank you. Your comment went to the town."; }}>
      <Area label="Your comment" name="body" required maxLength={3000} hint="Tell the town what stops you, and where." />
      <Pick label="Which place is it about?" name="place" defaultValue="" options={[["", "The whole plan"], ...places.map((p) => [p, p] as const)]} />
      <Field label="Your name" name="name" required={false} maxLength={100} hint="You can leave this empty. If you give it, it is printed in the plan with your comment." autoComplete="name" />
      <p className="hidden" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></p>
    </Form>
  );
}
