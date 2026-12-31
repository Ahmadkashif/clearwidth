import { byId } from "@/engine/checks";
import { asAnswer, type Place, type Reading, type Stop } from "@/product/walk";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
import { deleteFile, fileInUse, saveFile } from "@/server/files";

/** One photo for each question. A new one replaces the old one, but an adopted plan keeps the photo it was adopted with. */
export const POST = api(async ({ ws, req, params }) => {
  const stop = ws.data.get<Stop>("stop", params.id, "That stop"), given = await form(req), file = given.get("file"), check = byId.get(String(given.get("check")));
  if (!(file instanceof File)) throw new Oops(400, "Choose a photo first.");
  if (check?.kind !== stop.kind) throw new Oops(400, "That question belongs to another kind of stop.");
  const old = ws.data.list<Reading>("reading", { where: { stop_id: stop.id, check_id: check.id } })[0];
  const photo = await saveFile(ws.id, ws.userId, file, ["image/jpeg", "image/png"]);
  const saved = old ? ws.data.update<Reading>("reading", old.id, { photo_id: photo.id }) : ws.data.insert<Reading>("reading", { stop_id: stop.id, check_id: check.id, photo_id: photo.id, by_name: ws.userName, at: "1970-01-01T00:00:00.000Z" });
  if (old?.photo_id && !fileInUse(ws.id, old.photo_id)) deleteFile(ws.id, old.photo_id);
  ws.record("photo.added", `${ws.data.get<Place>("place", stop.place_id).name}, ${stop.name}: ${check.ask}`);
  return { answer: asAnswer(saved) };
});
