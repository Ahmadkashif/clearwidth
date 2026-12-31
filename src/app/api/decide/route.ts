import { byId } from "@/engine/checks";
import { Decide, type Place, type Reading, type Stop } from "@/product/walk";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";

const words: Record<string, string> = { fix: "fix", quantity: "size", price: "price", year: "year", other_way: "other way", done_on: "done on", done_note: "note" };
/** What a person decided about one job: which fix, how much, what price, which year, or that it is done. */
export const POST = api(async ({ ws, body }) => {
  const { readings, change } = await body(Decide);
  const rows = readings.map((id) => ws.data.get<Reading>("reading", id, "That barrier"));
  if (change.fix) for (const r of rows) if (!byId.get(r.check_id)!.fixes.includes(change.fix) && change.fix !== "quote") throw new Oops(400, "That fix does not remove this barrier.");
  const today = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  if (change.done_on && change.done_on > today) throw new Oops(400, "The day it was done can't be in the future.");
  db().transaction(() => {
    for (const r of rows) {
      const now = ws.data.update<Reading>("reading", r.id, change), stop = ws.data.get<Stop>("stop", r.stop_id), diff = (Object.keys(change) as (keyof typeof change)[]).filter((k) => r[k] !== now[k]);
      if (!diff.length) continue;
      const say = (x: Reading) => diff.map((k) => `${words[k]}: ${x[k] ?? "not set"}`).join(", ");
      ws.record(change.done_on ? "barrier.done" : "barrier.decided", `${ws.data.get<Place>("place", stop.place_id).name}, ${stop.name}: ${byId.get(r.check_id)!.ask}`, say(r), say(now));
    }
  })();
});
