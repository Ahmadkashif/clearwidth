import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { byId, checks, checksFor, kinds, type Kind } from "@/engine/checks";
import { fixById, fixes } from "@/engine/fixes";
import { judgeStop } from "@/engine/judge";
import { tools } from "@/engine/level";
import { type PlanDocument } from "@/engine/plan";
import { placeKinds, uses } from "@/engine/places";
import { documentOf, loadPlaces } from "@/product/walk";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { Browser, type Person, signUp, upload } from "./helpers";
import { addPlace, addStop, linkTo, png } from "./isolation-cases";
import { readPdf, readSheet } from "../read";

const now = () => new Date().toISOString();
const doc = (p: Person): PlanDocument => documentOf(scoped(p.ws), "Alder Mills");
/** Something a real walk would find: a good answer, and one that fails. */
const good = (id: string) => { const c = byId.get(id)!; return c.unit === "yesno" ? { answer: c.good } : { value: c.unit === "count" ? 8 : c.min !== undefined ? c.min : c.max !== undefined ? c.max / 2 : 1 }; };
const bad = (id: string) => { const c = byId.get(id)!; return c.unit === "yesno" ? { answer: c.good === "yes" ? "no" : "yes" } : { value: c.unit === "count" ? 0 : c.min !== undefined && c.min > 1 ? Math.floor(c.min / 2) : c.max! * 2 }; };
/** Walks a place to the end and fills in the plan, so that it can be adopted. */
async function finish(q: Person, place: string) {
  for (let turn = 0; turn < 40; turn++) for (const s of loadPlaces(scoped(q.ws), place).at(0)!.stops) for (const f of judgeStop(s.kind, s.answers, "after")) if (f.state === "open") await q.ok("PUT", `/api/stops/${s.id}/answer`, { check: f.check.id, ...good(f.check.id), ...(f.check.id === "route.lip" ? { value: 1 } : {}), at: now() }); else if (f.state === "ask") await q.ok("PUT", `/api/stops/${s.id}/answer`, { check: f.check.id, value: f.answer!.value, unless: "no", at: now() });
  await q.ok("PATCH", "/api/plan", { official_name: "Dana Whitlock", official_title: "Clerk", staff_50: "yes", streets: "yes", streets_note: "Four a year.", coordinator: "Pat", grievance: "Write to Pat.", notice: "We do not discriminate.", public_note: "Open meeting.", inspect_at: "Clerk's office" });
}
afterEach(() => { vi.useRealTimers(); });
let p: Person;
beforeAll(async () => { p = await signUp("Alder Mills"); db().prepare("update workspace set plan = 'region', stripe_status = 'active' where id = ?").run(p.ws); });

describe("every choice a person can make", () => {
  test.each(Object.keys(placeKinds))("a place of the kind %s starts with its stops", async (kind) => {
    const q = await signUp();
    const id = await addPlace(q, `A ${kind}`, kind), [place] = loadPlaces(scoped(q.ws), id);
    expect(place.stops.map((s) => s.kind)).toEqual(placeKinds[kind as keyof typeof placeKinds].stops.map(([k]) => k));
    expect(place.stops.every((s) => s.name.length > 2)).toBe(true);
  });
  test.each(Object.keys(uses))("how often it is used: %s", async (used) => {
    expect((await p.post("/api/places", { places: [{ name: `Used ${used}`, kind: "other", used: Number(used) }] })).status).toBe(200);
  });
  test.each(Object.keys(kinds) as Kind[])("a %s can be walked from the first question to the last, all good and all bad", async (kind) => {
    for (const how of [good, bad]) {
      const stop = await addStop(p, kind, (await addPlaceOnce(kind + how.name)));
      for (let turn = 0; turn < 60; turn++) {
        const s = loadPlaces(scoped(p.ws)).flatMap((x) => x.stops).find((x) => x.id === stop)!, next = judgeStop(kind, s.answers, s.built).find((f) => f.state === "open" || f.state === "ask");
        if (!next) break;
        const g = next.state === "ask" ? { value: next.answer!.value ?? undefined, answer: next.answer!.answer ?? undefined, unless: "no" } : how(next.check.id);
        await p.ok("PUT", `/api/stops/${stop}/answer`, { check: next.check.id, ...g, at: now() });
      }
      const s = loadPlaces(scoped(p.ws)).flatMap((x) => x.stops).find((x) => x.id === stop)!, states = judgeStop(kind, s.answers, s.built).map((f) => f.state);
      expect(states).not.toContain("open"); expect(states).not.toContain("ask");
      expect(states.includes("barrier"), `${kind} ${how.name}: ${states}`).toBe(how === bad);
    }
  });
  test.each(Object.keys(tools))("measured with: %s", async (tool) => {
    const stop = await addStop(p, "ramp", await addPlaceOnce("tools"));
    expect((await p.call("PUT", `/api/stops/${stop}/answer`, { check: "ramp.slope", value: 7, tool, at: now() })).status).toBe(200);
  });
  test.each(["before", "after", "unknown"])("built or changed: %s", async (built) => {
    const stop = await addStop(p, "controls", await addPlaceOnce("dates"));
    await p.ok("PATCH", `/api/stops/${stop}`, { built });
    await p.ok("PUT", `/api/stops/${stop}/answer`, { check: "controls.high", value: 53, unless: "yes", at: now() });
    const s = loadPlaces(scoped(p.ws)).flatMap((x) => x.stops).find((x) => x.id === stop)!;
    expect(judgeStop("controls", s.answers, s.built).find((f) => f.check.id === "controls.high")!.state).toBe({ before: "protected", after: "barrier", unknown: "date" }[built]);
  });
  test("every fix can be chosen for a barrier it removes, with a price and a year, and reaches the plan", async () => {
    const q = await signUp(), place = await addPlace(q, "Every fix", "restrooms"), left = new Set(fixes.map((f) => f.id));
    for (const c of checks) for (const fix of c.fixes) {
      if (!left.delete(fix)) continue;
      const stop = await addStop(q, c.kind, place); await q.ok("PATCH", `/api/stops/${stop}`, { built: "after" });
      const need = c.when && (c.when.is ? { answer: c.when.is, unless: c.when.unless } : { value: (c.when.over ?? 0) + 1 });
      if (need) await q.ok("PUT", `/api/stops/${stop}/answer`, { check: c.when!.check, ...need, at: now() });
      if (c.id === "parking.spaces" || c.id === "parking.van") await q.ok("PUT", `/api/stops/${stop}/answer`, { check: "parking.total", value: 40, at: now() });
      if (c.id === "play.ground") await q.ok("PUT", `/api/stops/${stop}/answer`, { check: "play.up", value: 8, at: now() });
      const { answer } = await q.ok("PUT", `/api/stops/${stop}/answer`, { check: c.id, ...bad(c.id), unless: c.unless ? "no" : undefined, at: now() });
      await q.ok("POST", "/api/decide", { readings: [answer.id], change: { fix, quantity: 2, price: 100, year: 2030 } });
      const job = documentOf(scoped(q.ws), "x").jobs.find((j) => j.key.startsWith(stop) && j.fixId === fix);
      expect(job, `${c.id} ${fix}`).toMatchObject({ cost: 200, year: 2030, pinned: true });
    }
    expect([...left]).toEqual([]);
  });
  test.each(["yes", "no"])("the town has 50 employees or runs streets: %s", async (v) => {
    await p.ok("PATCH", "/api/plan", { staff_50: v, streets: v });
    const ids = doc(p).needs.map((n) => n.id);
    expect([ids.includes("coordinator"), ids.includes("streets")]).toEqual([v === "yes", v === "yes"]);
  });
});
const made = new Map<string, string>();
const addPlaceOnce = async (name: string) => { if (!made.has(name)) { made.set(name, await addPlace(p, name, "sidewalk")); } return made.get(name)!; };

test("an answer sent twice counts once, and an older one never replaces a newer one", async () => {
  const stop = await addStop(p), url = `/api/stops/${stop}/answer`, early = "2026-12-01T10:00:00.000Z", late = "2026-12-01T11:00:00.000Z";
  const count = () => (db().prepare("select count(*) n from reading where stop_id = ?").get(stop) as { n: number }).n;
  await p.ok("PUT", url, { check: "ramp.slope", value: 9, at: late }); await p.ok("PUT", url, { check: "ramp.slope", value: 9, at: late });
  expect(count()).toBe(1);
  expect(await p.ok("PUT", url, { check: "ramp.slope", value: 7, at: early })).toMatchObject({ kept: true, answer: { value: 9 } });
  expect(db().prepare("select count(*) n from audit where workspace_id = ? and subject like '%steepest part of the ramp%' and action like 'answer.%' and after like '%9%'").get(p.ws)).toEqual({ n: 1 });
});

test("a photo before an answer, a new photo, and an answer after it all stay together", async () => {
  const stop = await addStop(p), f = () => { const x = upload("ramp.png", png); x.set("check", "ramp.lip"); return x; };
  const one = (await p.ok("POST", `/api/stops/${stop}/photo`, f())).answer.photo, two = (await p.ok("POST", `/api/stops/${stop}/photo`, f())).answer.photo;
  expect([(await p.get(`/api/files/${one}`)).status, (await p.get(`/api/files/${two}`)).status]).toEqual([404, 200]);
  expect((await p.ok("PUT", `/api/stops/${stop}/answer`, { check: "ramp.lip", value: 0.5, note: "By the mail box", at: now() })).answer).toMatchObject({ photo: two, value: 0.5, note: "By the mail box" });
  await p.ok("DELETE", `/api/stops/${stop}`);
  expect((await p.get(`/api/files/${two}`)).status).toBe(404);
});

test("answers that make no sense are refused in plain words", async () => {
  const stop = await addStop(p), put = async (b: object) => { const r = await p.call("PUT", `/api/stops/${stop}/answer`, { at: now(), ...b }); return [r.status, (await r.json()).error]; };
  expect(await put({ check: "ramp.slope", value: 900 })).toEqual([400, expect.stringContaining("too big")]);
  expect(await put({ check: "ramp.slope", answer: "yes" })).toEqual([400, expect.stringContaining("Enter a number")]);
  expect(await put({ check: "ramp.edges", value: 4 })).toEqual([400, expect.stringContaining("Answer yes or no")]);
  expect(await put({ check: "ramp.width", value: 40, tool: "phone" })).toEqual([400, expect.stringContaining("only measure slope")]);
  expect(await put({ check: "door.width", value: 40 })).toEqual([400, expect.stringContaining("another kind of stop")]);
  expect(await put({ check: "nope", value: 40 })).toEqual([400, expect.stringContaining("does not exist")]);
});

test("a new measurement undoes a decision that it was done", async () => {
  const q = await signUp(), stop = await addStop(q), put = (value: number) => q.ok("PUT", `/api/stops/${stop}/answer`, { check: "ramp.lip", value, at: now() });
  const { answer } = await put(1);
  await q.ok("POST", "/api/decide", { readings: [answer.id], change: { done_on: "2026-06-01", done_note: "Ground down" } });
  expect([doc(q).jobs.length, doc(q).done.length]).toEqual([0, 1]);
  await put(1.5);
  expect([doc(q).jobs.length, doc(q).done.length]).toEqual([1, 0]);
  const wrong = await q.post("/api/decide", { readings: [answer.id], change: { fix: "sink" } });
  expect([wrong.status, (await wrong.json()).error]).toEqual([400, "That fix does not remove this barrier."]);
  expect((await q.post("/api/decide", { readings: [answer.id], change: { done_on: "2090-01-01" } })).status).toBe(400);
});

test("your price replaces the planning price until you take it away", async () => {
  const q = await signUp(), stop = await addStop(q);
  await q.ok("PUT", `/api/stops/${stop}/answer`, { check: "ramp.lip", value: 1, at: now() });
  const cost = () => doc(q).jobs[0].price, first = cost();
  await q.ok("PUT", "/api/prices", { fix: "grind", price: 77, source: "Quote" }); expect(cost()).toBe(77);
  await q.ok("PUT", "/api/prices", { fix: "grind", price: null }); expect(cost()).toBe(first);
});

test("the sample town has something in every list, and its files hold what the screens show", async () => {
  const s = new Browser(); await s.ok("POST", "/api/sample");
  const ws = (db().prepare("select id from workspace where sample = 1 order by created_at desc").get() as { id: string }).id, data = scoped(ws), d = documentOf(data, "Town of Marlow Falls");
  for (const k of ["places", "jobs", "done", "years", "protected", "dates", "close", "other", "comments", "priceSources"] as const) expect([k, d[k].length > 0]).toEqual([k, true]);
  expect(d.never).toEqual([]);
  expect(d.years.reduce((n, y) => n + y.cost, 0)).toBe(d.totals.cost);
  expect(d.places.reduce((n, x) => n + x.cost, 0)).toBe(d.totals.cost);
  const times = (db().prepare("select at from audit where workspace_id = ? order by id").all(ws) as { at: string }[]).map((x) => x.at);
  expect(times).toEqual([...times].sort());
  const plans = data.list<{ id: string; adopted_at: string | null }>("plan");
  expect(plans.map((x) => !!x.adopted_at).sort()).toEqual([false, true]);
  for (const { id, adopted_at } of plans) {
    const bytes = new Uint8Array(await (await s.get(`/api/plans/${id}/pdf`)).arrayBuffer()), pdf = await readPdf(bytes), shown = documentOf(data, "Town of Marlow Falls", data.get("plan", id));
    expect(pdf.colliding).toEqual([]);
    expect([pdf.marked, pdf.title]).toEqual([true, "ADA transition plan, Town of Marlow Falls"]);
    expect(pdf.text).toContain(adopted_at ? "Adopted " : "Not adopted yet");
    const flat = pdf.text.replace(/\s/g, "");
    for (const j of shown.jobs) for (const say of [j.fix.toLowerCase(), j.method, ...j.problems.map((x) => x.say)]) expect(flat).toContain(say.replace(/\s/g, ""));
    for (const y of shown.years) expect(pdf.text).toContain(`Steps in ${y.year}`);
    for (const c of shown.comments) expect(flat).toContain(c.body.replace(/\s/g, ""));
    expect(pdf.text).toContain(`$${shown.totals.cost.toLocaleString("en-US")}`);
    expect(pdf.roles).toMatchObject({ H1: 1, Table: expect.any(Number), L: expect.any(Number), TH: expect.any(Number) });
    expect(pdf.alts.length).toBeGreaterThan(0);
    expect(pdf.pages.at(-1)).toContain(`${pdf.pages.length} of ${pdf.pages.length}`);
    const sheet = readSheet(new Uint8Array(await (await s.get(`/api/plans/${id}/sheet`)).arrayBuffer()));
    expect(sheet.Work.length).toBe(shown.jobs.length + 2);
    expect(Math.round(Number(sheet.Work.at(-1)![9]))).toBe(shown.totals.cost);
    expect(sheet.Years.slice(1).reduce((n, r) => n + Number(r[2]), 0)).toBe(shown.totals.cost);
  }
});

test("a plan is adopted only when it is ready, by an owner, and stays as it was", async () => {
  const q = await signUp("Alder Mills"), place = await addPlace(q, "Kiosk", "sidewalk"), body = { name: "Dana Whitlock", on: "2026-12-30", sure: true };
  const early = await q.post("/api/plan/adopt", body);
  expect([early.status, (await early.json()).error]).toEqual([409, expect.stringContaining("Finish the walk")]);
  await finish(q, place);
  expect(doc(q).needs.filter((n) => n.must && !n.ok)).toEqual([]);
  expect((await q.post("/api/plan/adopt", { ...body, sure: false })).status).toBe(400);
  expect((await q.post("/api/plan/adopt", { ...body, on: "2090-01-01" })).status).toBe(400);
  const { id } = await q.ok("POST", "/api/plan/adopt", body);
  await q.ok("DELETE", `/api/places/${place}`);
  const pdf = await readPdf(new Uint8Array(await (await q.get(`/api/plans/${id}/pdf`)).arrayBuffer()));
  expect(pdf.text).toContain("Adopted December 30, 2026 by Dana Whitlock"); expect(pdf.text).toContain("Kiosk");
  expect((await (await q.get(`/api/plans/${id}/pdf`)).headers.get("content-disposition"))!).toContain("Alder%20Mills");
  expect(doc(q).places).toEqual([]);
  expect(fixById.size).toBe(fixes.length); expect(checksFor("ramp").length).toBeGreaterThan(5);
});

test("an empty town still gets a plan it can open", async () => {
  const q = await signUp("Tiny"); await q.ok("PATCH", "/api/plan", { budget: 1000 });
  const { id } = db().prepare("select id from plan where workspace_id = ?").get(q.ws) as { id: string }, pdf = await readPdf(new Uint8Array(await (await q.get(`/api/plans/${id}/pdf`)).arrayBuffer()));
  expect(pdf.text).toContain("There is no work to schedule"); expect(pdf.colliding).toEqual([]);
});

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: comments close, work is done and a plan is adopted by the day there", async (zone, moment, day) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(moment) });
  const next = (n: number) => new Date(Date.parse(day) + n * 86400_000).toISOString().slice(0, 10);
  const q = await signUp("Alder Mills"); await q.ok("PUT", "/api/workspace/zone", { zone });
  const token = await linkTo(q), until = async (d: string) => { await q.ok("PATCH", "/api/plan", { comments_until: d }); return (await new Browser().post(`/api/shared/${token}`, { body: "The ramp is steep" })).status; };
  expect([await until(day), await until(next(-1))]).toEqual([200, 409]);
  db().prepare("update comment set created_at = ? where workspace_id = ?").run(new Date(moment).toISOString(), q.ws); // The database has its own clock.
  expect([doc(q).made, doc(q).comments[0].created_at]).toEqual([day, day]);

  const place = await addPlace(q, "Kiosk", "sidewalk"), stop = await addStop(q, "ramp", place), { answer } = await q.ok("PUT", `/api/stops/${stop}/answer`, { check: "ramp.lip", value: 1, at: now() });
  const done = async (done_on: string) => (await q.post("/api/decide", { readings: [answer.id], change: { done_on } })).status;
  expect([await done(next(1)), await done(day)]).toEqual([400, 200]);

  await finish(q, place);
  const adopt = async (on: string) => (await q.post("/api/plan/adopt", { name: "Dana Whitlock", on, sure: true })).status;
  expect([await adopt(next(1)), await adopt(day)]).toEqual([400, 200]);
  // A new zone doesn't move a day that is saved.
  await q.ok("PUT", "/api/workspace/zone", { zone: "Pacific/Honolulu" });
  expect(db().prepare("select adopted_on from plan where workspace_id = ? and adopted_on is not null").all(q.ws)).toEqual([{ adopted_on: day }]);
});

test("on the evening of December 31 a new plan still starts next year", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T01:00:00Z") });
  const q = await signUp(); await q.ok("PATCH", "/api/plan", { official_name: "Dana Whitlock" });
  expect(db().prepare("select start_year from plan where workspace_id = ?").get(q.ws)).toEqual({ start_year: 2027 });
});
