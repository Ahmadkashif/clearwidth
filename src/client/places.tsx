"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { placeKinds, type PlaceKind, readPlaces, type Use, uses } from "@/engine/places";
import { Area, Pick } from "./fields";
import { Field, Form } from "./form";
import { send } from "./send";

const kinds = Object.entries(placeKinds).map(([k, v]) => [k, v.name] as const), often = Object.entries(uses).reverse().map(([k, v]) => [k, v.name] as const);

/** Paste the town's list. We guess what each one is, and the person corrects it before anything is saved. */
export function AddPlaces({ open }: { open: boolean }) {
  const [text, setText] = useState(""), [rows, setRows] = useState<ReturnType<typeof readPlaces> | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), router = useRouter();
  const set = (i: number, v: object) => setRows((r) => r!.map((x, n) => (n === i ? { ...x, ...v } : x)));
  async function save() {
    setBusy(true); setError("");
    try { const { added, skipped } = await send<{ added: { id: string }[]; skipped: number }>("/api/places", { places: rows }); setRows(null); setText(""); if (skipped) setError(`${skipped} ${skipped === 1 ? "place was" : "places were"} already on your list.`); if (added.length === 1) router.push(`/app/places/${added[0].id}`); else router.refresh(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  return (
    <details className="add" open={open}>
      <summary>Add places</summary>
      {!rows
        ? <form onSubmit={(e) => { e.preventDefault(); const r = readPlaces(text); if (r.length) { setRows(r); setError(""); } else setError("Write at least one place, one on each line."); }}>
          <Area label="Your buildings, parks, lots and sidewalks" hint="One on each line. You can paste a column from a spreadsheet. An address after a comma is fine." value={text} onChange={(e) => setText(e.target.value)} placeholder={"Town Hall, 12 Main Street\nLibrary\nRiverside Park"} />
          <button type="submit" className="button">Check the list</button>
        </form>
        : <div>
          <p>We guessed what each one is. Change what is wrong, then add them.</p>
          <ul className="guess">{rows.map((r, i) => <li key={i}>
            <p data-part="field"><label htmlFor={`pn${i}`}>Name</label><input id={`pn${i}`} type="text" value={r.name} maxLength={120} onChange={(e) => set(i, { name: e.target.value })} /></p>
            <Pick label="Kind" value={r.kind} onChange={(e) => set(i, { kind: e.target.value as PlaceKind })} options={kinds} />
            <Pick label="Used" value={r.used} onChange={(e) => set(i, { used: Number(e.target.value) as Use })} options={often} />
            <button type="button" aria-label={`Leave out ${r.name}`} onClick={() => setRows((x) => (x!.length > 1 ? x!.filter((_, n) => n !== i) : null))}>Leave out</button>
          </li>)}</ul>
          <p className="row"><button type="button" className="button" disabled={busy} onClick={save}>{`Add ${rows.length} ${rows.length === 1 ? "place" : "places"}`}</button><button type="button" onClick={() => setRows(null)}>Back to the list</button></p>
        </div>}
      <p role="alert" data-part="error">{error}</p>
    </details>
  );
}
export function EditPlace({ place }: { place: { id: string; name: string; address: string; kind: PlaceKind; used: Use } }) {
  const router = useRouter();
  return (
    <Form button="Save place" action={async (v) => { await send(`/api/places/${place.id}`, v, "PATCH"); router.refresh(); return "Saved."; }}>
      <Field label="Name" name="name" defaultValue={place.name} maxLength={120} />
      <Field label="Address" name="address" defaultValue={place.address} required={false} maxLength={200} />
      <Pick label="Kind" name="kind" defaultValue={place.kind} options={kinds} hint="Changing this does not change the stops." />
      <Pick label="How often people use it" name="used" defaultValue={place.used} options={often} hint="The most used places come first in the plan." />
    </Form>
  );
}
