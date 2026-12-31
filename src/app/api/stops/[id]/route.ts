import { type Place, type Reading, type Stop, StopChange } from "@/product/walk";
import { api } from "@/server/api";
import { deleteFile, fileInUse } from "@/server/files";

const whole = (place: string, stop: string) => `${place}, ${stop}`;
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<Stop>("stop", params.id, "That stop"), place = ws.data.get<Place>("place", old.place_id), stop = ws.data.update<Stop>("stop", params.id, await body(StopChange), "That stop");
  if (old.name !== stop.name) ws.record("stop.renamed", whole(place.name, stop.name), old.name, stop.name);
  if (old.built !== stop.built) ws.record("stop.dated", whole(place.name, stop.name), old.built, stop.built);
  return { ok: true };
});
export const DELETE = api(({ ws, params }) => {
  const stop = ws.data.get<Stop>("stop", params.id, "That stop"), place = ws.data.get<Place>("place", stop.place_id);
  const photos = ws.data.list<Reading>("reading", { where: { stop_id: stop.id } }).map((r) => r.photo_id).filter((x) => x !== null);
  ws.data.remove("stop", stop.id);
  // A photo that an adopted plan shows stays with that plan.
  for (const id of photos) if (!fileInUse(ws.id, id)) deleteFile(ws.id, id);
  ws.record("stop.deleted", whole(place.name, stop.name));
});
