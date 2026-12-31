import { expect, test } from "vitest";
import { byId } from "@/engine/checks";
import { judgeStop } from "@/engine/judge";
import { loadPlaces } from "@/product/walk";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { join, signUp, upload } from "./helpers";
import { addPlace, png } from "./isolation-cases";

const good = (id: string) => { const c = byId.get(id)!; return c.unit === "yesno" ? { answer: c.good } : { value: c.unit === "count" ? 8 : c.min !== undefined ? c.min : c.max !== undefined ? c.max / 2 : 1 }; };

test("a member can't delete a photo that an adopted plan shows", async () => {
  const o = await signUp("Alder Mills"), m = await join(o), place = await addPlace(o, "Kiosk", "sidewalk"), at = () => new Date().toISOString();
  let photo = "";
  for (let turn = 0; turn < 40; turn++) for (const s of loadPlaces(scoped(o.ws), place)[0]!.stops) for (const f of judgeStop(s.kind, s.answers, "after")) {
    const url = `/api/stops/${s.id}`, check = f.check.id;
    if (f.state === "open") await o.ok("PUT", `${url}/answer`, { check, ...(check === "route.lip" ? { value: 1 } : good(check)), at: at() });
    else if (f.state === "ask") await o.ok("PUT", `${url}/answer`, { check, value: f.answer!.value, unless: "no", at: at() });
    if (check === "route.lip" && !photo) { const x = upload("lip.png", png); x.set("check", check); photo = (await o.ok("POST", `${url}/photo`, x)).answer.photo; }
  }
  await o.ok("PATCH", "/api/plan", { official_name: "Dana Whitlock", official_title: "Clerk", staff_50: "yes", streets: "yes", streets_note: "Four a year.", coordinator: "Pat", grievance: "Write to Pat.", notice: "We do not discriminate.", public_note: "Open meeting.", inspect_at: "Clerk's office" });
  const { id } = await o.ok("POST", "/api/plan/adopt", { name: "Dana Whitlock", on: "2026-12-30", sure: true });
  expect((db().prepare("select document from plan where id = ?").get(id) as { document: string }).document).toContain(photo);
  expect((await m.call("DELETE", `/api/files/${photo}`)).status).toBe(409);
  expect((await o.get(`/api/files/${photo}`)).status).toBe(200);
});
