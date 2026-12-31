import { draftOf, PlanChange } from "@/product/walk";
import { api } from "@/server/api";

const words: Record<string, string> = { official_name: "official", official_title: "title", official_contact: "contact", budget: "yearly budget", start_year: "first year", add_percent: "added percent", staff_50: "50 or more employees", streets: "runs streets", streets_note: "streets section", coordinator: "coordinator", grievance: "complaint steps", notice: "public notice", alternate: "other formats", public_note: "public part", inspect_at: "where to read it", comments_until: "comments until" };
export const PATCH = api(async ({ ws, body }) => {
  const old = draftOf(ws.data), change = await body(PlanChange), now = ws.data.update<typeof old>("plan", old.id, change);
  const diff = (Object.keys(change) as (keyof typeof change)[]).filter((k) => old[k] !== now[k]), say = (x: typeof old) => diff.map((k) => `${words[k]}: ${String(x[k] ?? "").slice(0, 80) || "empty"}`).join(", ");
  if (diff.length) ws.record("plan.changed", null, say(old), say(now));
});
