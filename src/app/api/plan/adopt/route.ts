import { ready } from "@/engine/plan";
import { Adopt, documentOf, draftOf, type PlanRow } from "@/product/walk";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";

/** Keeps the plan as it is today, word for word, under the name of the person who adopts it. A new draft starts from it. */
export const POST = api(async ({ ws, body }) => {
  const { name, on } = await body(Adopt), draft = draftOf(ws.data), document = documentOf(ws.data, ws.name, draft);
  if (!ready(document)) throw new Oops(409, `The plan is not ready. ${document.needs.find((n) => !n.ok && n.must)!.say}`, "not_ready");
  if (on > new Date(Date.now() + 86400_000).toISOString().slice(0, 10)) throw new Oops(400, "The day of adoption can't be in the future.");
  document.adopted = { on, by: name };
  const { id: _i, workspace_id: _w, adopted_at: _a, adopted_on: _o, adopted_by: _b, document: _d, created_at: _c, comments_until: _u, ...settings } = draft;
  db().transaction(() => {
    ws.data.update<PlanRow>("plan", draft.id, { adopted_at: new Date().toISOString(), adopted_on: on, adopted_by: name, document: JSON.stringify(document) });
    ws.data.insert("plan", settings);
    ws.record("plan.adopted", `Adopted by ${name}`);
  })();
  return { id: draft.id };
}, { owner: true });
