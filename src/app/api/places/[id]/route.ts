import { type Place, PlaceChange } from "@/product/walk";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { deleteFile, fileInUse } from "@/server/files";

export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<Place>("place", params.id, "That place"), place = ws.data.update<Place>("place", params.id, await body(PlaceChange), "That place");
  const pick = (p: Place) => `${p.name}, ${p.address}, ${p.kind}, ${p.used}`;
  if (pick(old) !== pick(place)) ws.record("place.changed", place.name, pick(old), pick(place));
  return { ok: true };
});
/** Also deletes the photos taken there, except those an adopted plan shows. */
export const DELETE = api(({ ws, params }) => {
  const place = ws.data.get<Place>("place", params.id, "That place");
  const photos = db().prepare("select r.photo_id id from reading r join stop s on s.id = r.stop_id where s.place_id = ? and r.workspace_id = ? and r.photo_id is not null").all(place.id, ws.id) as { id: string }[];
  ws.data.remove("place", place.id);
  for (const { id } of photos) if (!fileInUse(ws.id, id)) deleteFile(ws.id, id);
  ws.record("place.deleted", place.name);
});
