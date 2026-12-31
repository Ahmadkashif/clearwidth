import { kinds } from "@/engine/checks";
import { NewStop, type Place, type Stop } from "@/product/walk";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(async ({ ws, params, body }) => {
  const place = ws.data.get<Place>("place", params.id, "That place"), given = await body(NewStop);
  const all = ws.data.list<Stop>("stop", { where: { place_id: place.id }, order: "sort" });
  if (all.length >= 150) throw new Oops(400, "One place can have 150 stops. Split it into two places.");
  const base = given.name || kinds[given.kind].one, names = new Set(all.map((s) => s.name));
  let name = base; for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
  const stop = ws.data.insert<Stop>("stop", { place_id: place.id, kind: given.kind, name, sort: (all.at(-1)?.sort ?? -1) + 1 });
  ws.record("stop.added", `${place.name}, ${name}`);
  return { stop: { id: stop.id, kind: stop.kind, name: stop.name, built: stop.built, sort: stop.sort, answers: [] } };
});
