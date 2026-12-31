import { expect, test } from "vitest";
import { byId } from "@/engine/checks";
import { judgeStop } from "@/engine/judge";
import { loadPlaces } from "@/product/walk";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { join, type Person, signUp, upload } from "./helpers";
import { addPlace, png } from "./isolation-cases";

const good = (id: string) => { const c = byId.get(id)!; return c.unit === "yesno" ? { answer: c.good } : { value: c.unit === "count" ? 8 : c.min !== undefined ? c.min : c.max !== undefined ? c.max / 2 : 1 }; };
const shoot = async (p: Person, stop: string) => { const x = upload("lip.png", png); x.set("check", "route.lip"); return (await p.ok("POST", `/api/stops/${stop}/photo`, x)).answer.photo as string; };

/** A town with one place, one barrier with a photo, and a plan that a named official adopted. */
async function adopted() {
  const o = await signUp("Alder Mills"), m = await join(o), place = await addPlace(o, "Kiosk", "sidewalk"), at = () => new Date().toISOString();
  let photo = "", stop = "";
  for (let turn = 0; turn < 40; turn++) for (const s of loadPlaces(scoped(o.ws), place)[0]!.stops) for (const f of judgeStop(s.kind, s.answers, "after")) {
    const url = `/api/stops/${s.id}`, check = f.check.id;
    if (f.state === "open") await o.ok("PUT", `${url}/answer`, { check, ...(check === "route.lip" ? { value: 1 } : good(check)), at: at() });
    else if (f.state === "ask") await o.ok("PUT", `${url}/answer`, { check, value: f.answer!.value, unless: "no", at: at() });
    if (check === "route.lip" && !photo) { stop = s.id; photo = await shoot(o, stop); }
  }
  await o.ok("PATCH", "/api/plan", { official_name: "Dana Whitlock", official_title: "Clerk", staff_50: "yes", streets: "yes", streets_note: "Four a year.", coordinator: "Pat", grievance: "Write to Pat.", notice: "We do not discriminate.", public_note: "Open meeting.", inspect_at: "Clerk's office" });
  const { id } = await o.ok("POST", "/api/plan/adopt", { name: "Dana Whitlock", on: "2026-12-30", sure: true });
  expect((db().prepare("select document from plan where id = ?").get(id) as { document: string }).document).toContain(photo);
  const status = async (file: string) => (await o.get(`/api/files/${file}`)).status, pictures = async () => Buffer.from(await (await o.get(`/api/plans/${id}/pdf`)).arrayBuffer()).toString("latin1").split("/Subtype /Image").length - 1;
  expect(await pictures()).toBeGreaterThan(0);
  return { o, m, place, stop, photo, status, pictures };
}

test("a member can't delete a photo that an adopted plan shows", async () => {
  const { m, photo, status } = await adopted();
  expect((await m.call("DELETE", `/api/files/${photo}`)).status).toBe(409);
  expect(await status(photo)).toBe(200);
});

test("a new photo shows at the stop, and the adopted plan keeps the old one", async () => {
  const { o, m, place, stop, photo, status, pictures } = await adopted(), before = await pictures(), second = await shoot(m, stop);
  expect(await status(photo)).toBe(200);
  expect(await pictures()).toBe(before);
  const now = () => loadPlaces(scoped(o.ws), place)[0]!.stops.find((s) => s.id === stop)!.answers.find((a) => a.check === "route.lip")!.photo;
  expect(now()).toBe(second);
  // No plan was adopted with the second photo, so it goes when a third replaces it.
  const third = await shoot(m, stop);
  expect(now()).toBe(third);
  expect(await status(second)).toBe(404);
});

test("deleting the stop or the place leaves the adopted plan its photo", async () => {
  const a = await adopted(), before = await a.pictures();
  await a.m.ok("DELETE", `/api/stops/${a.stop}`);
  expect([await a.status(a.photo), await a.pictures()]).toEqual([200, before]);
  const b = await adopted(), later = await shoot(b.m, b.stop);
  await b.m.ok("DELETE", `/api/places/${b.place}`);
  expect([await b.status(b.photo), await b.pictures(), await b.status(later)]).toEqual([200, before, 404]);
});
