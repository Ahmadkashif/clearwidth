import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { EditPlace } from "@/client/places";
import { PlaceWalk } from "@/client/walk";
import { loadPlaces, type Place } from "@/product/walk";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
export const metadata: Metadata = { title: "Walk" };

export default async function Page({ params }: PageProps<"/app/places/[id]">) {
  const { id } = await params, ws = await pageWorkspace(), place = ws.data.find<Place>("place", id);
  if (!place) notFound();
  const can = standing(ws.id).canWrite, [p] = loadPlaces(ws.data, id);
  return (
    <>
      <h1>{place.name}</h1>
      {place.address && <p>{place.address}</p>}
      <PlaceWalk place={{ id, name: place.name }} first={p.stops} readOnly={!can} />
      {can && <details className="about"><summary>Edit or delete this place</summary><EditPlace place={{ id, name: place.name, address: place.address, kind: place.kind, used: place.used }} /><Do path={`/api/places/${id}`} method="DELETE" then="/app" confirm={`Delete ${place.name}, its answers and its photos? A photo in an adopted plan stays with that plan.`}>Delete this place</Do></details>}
    </>
  );
}
