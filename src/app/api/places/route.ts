import { kinds } from "@/engine/checks";
import { placeKinds } from "@/engine/places";
import { NewPlaces, type Place, placesOf } from "@/product/walk";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws }) => ({ places: placesOf(ws.data).map(({ id, name, address, kind, used }) => ({ id, name, address, kind, used })) }));

/** Adds places, each with the stops a walk through that kind of place usually has. */
export const POST = api(async ({ ws, body }) => {
  const { places } = await body(NewPlaces);
  const have = new Set(placesOf(ws.data).map((p) => p.name.toLowerCase())), fresh = places.filter((p) => !have.has(p.name.toLowerCase()) && have.add(p.name.toLowerCase()));
  if (fresh.length) assertRoom(ws.id, "places", { adding: fresh.length });
  const added = db().transaction(() => fresh.map((p) => {
    const place = ws.data.insert<Place>("place", p);
    placeKinds[p.kind].stops.forEach(([kind, name], sort) => ws.data.insert("stop", { place_id: place.id, kind, name: name ?? kinds[kind].one, sort }));
    ws.record("place.added", place.name);
    return { id: place.id, name: place.name };
  }))();
  return { added, skipped: places.length - fresh.length };
});
