import { byId } from "@/engine/checks";
import { sayValue } from "@/engine/judge";
import { asAnswer, Given, type Place, type Reading, type Stop } from "@/product/walk";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

/**
 * One answer. Sending it twice changes nothing, and an answer that waited on a phone never replaces a newer one.
 */
export const PUT = api(async ({ ws, params, body }) => {
  const stop = ws.data.get<Stop>("stop", params.id, "That stop"), g = await body(Given), c = byId.get(g.check)!;
  if (c.kind !== stop.kind) throw new Oops(400, "That question belongs to another kind of stop.");
  const at = new Date(Math.min(Date.parse(g.at), Date.now())).toISOString();
  const old = ws.data.list<Reading>("reading", { where: { stop_id: stop.id, check_id: g.check } })[0];
  if (old && old.at > at) return { answer: asAnswer(old), kept: true };
  const now = g.clear
    ? { value: null, answer: null, skip: 0, unless_answer: null, tool: null }
    : { value: g.skip ? null : g.value ?? null, answer: g.skip ? null : g.answer ?? null, skip: Number(g.skip), unless_answer: g.skip ? null : g.unless ?? null, tool: g.skip ? null : g.tool ?? null };
  const same = !old ? g.clear : old.value === now.value && old.answer === now.answer && !!old.skip === !!now.skip && old.unless_answer === now.unless_answer && old.tool === now.tool;
  // A new measurement is a new fact: what was decided about the old one stays only while the answer is the same.
  const forget = old && !same && (old.done_on || old.other_way) ? { done_on: null, done_note: null, other_way: null } : {};
  const row = { ...now, ...(g.note === undefined ? {} : { note: g.note }), by_name: ws.userName, at, ...forget };
  const saved = old ? ws.data.update<Reading>("reading", old.id, row) : ws.data.insert<Reading>("reading", { stop_id: stop.id, check_id: g.check, ...row });
  const say = (r: { value: number | null; answer: string | null; skip: number; unless_answer?: string | null }) => (r.skip ? "does not apply" : r.value != null ? sayValue(c, r.value) : r.answer ?? "no answer") + (r.unless_answer ? `, then ${r.unless_answer}` : "");
  if (!same) ws.record(old ? "answer.changed" : "answer.given", `${ws.data.get<Place>("place", stop.place_id).name}, ${stop.name}: ${c.ask}`, old && say(old), say(now));
  else if (g.note !== undefined && g.note !== (old?.note ?? "")) ws.record("note.changed", `${stop.name}: ${c.ask}`, old?.note, g.note);
  return { answer: asAnswer(saved) };
});
