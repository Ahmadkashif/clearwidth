"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { byId, kinds, type Kind, sources } from "@/engine/checks";
import { fixById } from "@/engine/fixes";
import { type Built, type Finding, isDone, judgeStop, sayValue } from "@/engine/judge";
import { money } from "@/engine/numbers";
import type { StopIn } from "@/engine/work";
import { suggestFix } from "@/engine/work";
import type { AnswerRow } from "@/product/walk";
import { Mark, stateWords } from "@/ui/mark";
import { Ask, type Value } from "./ask";
import { Pick, YesNo } from "./fields";
import { add, drop, flush, type Item, keep, shrink, waiting } from "./queue";
import { send } from "./send";

export type WalkStop = Omit<StopIn, "answers"> & { answers: AnswerRow[] };
const built: readonly (readonly [Built, string])[] = [["unknown", "Not known yet"], ["before", "Before March 15, 2012"], ["after", "On or after March 15, 2012"]];
/** The barrier was removed since it was measured. */
const fixed = (answers: AnswerRow[], check: string) => answers.some((a) => a.check === check && a.doneOn);
const blank = (check: string): AnswerRow => ({ id: "", check, value: null, answer: null, skip: false, unless: null, tool: null, note: "", photo: null, at: "", by: "", fix: null, quantity: null, price: null, year: null, otherWay: null, doneOn: null, doneNote: null });

/** The whole walk through one place. It keeps working without a signal: answers wait in the phone and go when they can. */
export function PlaceWalk({ place, first, readOnly }: { place: { id: string; name: string }; first: WalkStop[]; readOnly: boolean }) {
  const [stops, setStops] = useState(first), [at, setAt] = useState<string | null>(null), [check, setCheck] = useState<string | null>(null), [left, setLeft] = useState<Item[]>([]), [net, setNet] = useState(""), [toast, setToast] = useState<{ say: string; check: string } | null>(null), [error, setError] = useState(""), [shots, setShots] = useState<Record<string, string>>({});
  const head = useRef<HTMLHeadingElement>(null), busy = useRef(false), again = useRef(false);
  const change = useCallback((stop: string, id: string, now: Partial<AnswerRow>) => setStops((all) => all.map((s) => (s.id !== stop ? s : { ...s, answers: s.answers.some((a) => a.check === id) ? s.answers.map((a) => (a.check === id ? { ...a, ...now } : a)) : [...s.answers, { ...blank(id), ...now }] }))), []);

  const push = useCallback(async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    let how;
    do {
      again.current = false;
      how = await flush(place.id, (item, out) => { if (out.answer) change(item.stop, out.answer.check, item.photo ? { id: out.answer.id as string, photo: out.answer.photo as string } : { id: out.answer.id as string }); });
      setLeft(await waiting(place.id));
    } while (again.current && how === "done");
    busy.current = false;
    setNet(how === "offline" ? "No signal. Your answers are kept in this phone and go by themselves later." : how === "signed out" ? "You were signed out. Sign in again in another tab and your answers will go." : how === "later" ? "The server is busy. Your answers are kept and will be sent again." : "");
  }, [place.id, change]);
  useEffect(() => {
    // What a closed page left behind is shown at once, then sent.
    void waiting(place.id).then((items) => {
      for (const i of items) if (i.json && i.check && !i.error) change(i.stop, i.check, fromSent(i.json)); else if (i.json?.built) setStops((all) => all.map((s) => (s.id === i.stop ? { ...s, built: i.json!.built as Built } : s)));
      setLeft(items); if (items.length) void push();
    });
    const go = () => void push(), timer = setInterval(() => { void waiting(place.id).then((w) => { if (w.some((i) => !i.error)) go(); }); }, 15_000);
    window.addEventListener("online", go);
    return () => { clearInterval(timer); window.removeEventListener("online", go); };
  }, [place.id, push, change]);
  // The address says which stop is open, so Back goes to the list and a reload stays put.
  useEffect(() => {
    const look = () => { const id = window.location.hash.slice(1); setAt(id && first.concat(stops).some((s) => s.id === id) ? id : null); setCheck(null); setToast(null); };
    look(); window.addEventListener("hashchange", look); return () => window.removeEventListener("hashchange", look);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops.length]);
  useEffect(() => { if (at) { head.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); } }, [at]);

  const queue = async (item: Item) => { await add(item); setLeft(await waiting(place.id)); void push(); };
  const stop = stops.find((s) => s.id === at), found = stop ? judgeStop(stop.kind, stop.answers, stop.built) : [];
  const current = check === "end" ? undefined : found.find((f) => f.check.id === check) ?? found.find((f) => !isDone(f));

  function save(f: Finding, given: Partial<Value> & { skip?: boolean; unless?: "yes" | "no" | null; clear?: boolean; note?: string }) {
    if (!stop) return;
    const old = stop.answers.find((a) => a.check === f.check.id) ?? blank(f.check.id), when = new Date().toISOString();
    const now: AnswerRow = given.note !== undefined ? { ...old, note: given.note } : given.clear ? { ...old, value: null, answer: null, skip: false, unless: null, tool: null } : given.unless !== undefined ? { ...old, unless: given.unless } : { ...old, value: given.value ?? null, answer: given.answer ?? null, skip: !!given.skip, unless: null, tool: given.tool ?? null };
    if (given.note === undefined) Object.assign(now, { doneOn: null, otherWay: null });
    change(stop.id, f.check.id, now);
    const empty = !now.skip && now.value == null && now.answer == null;
    void queue({ place: place.id, stop: stop.id, check: f.check.id, url: `/api/stops/${stop.id}/answer`, method: "PUT", json: { check: f.check.id, value: now.value, answer: now.answer, skip: now.skip, unless: now.unless, tool: now.tool, note: now.note, at: when, clear: empty } });
    if (given.note !== undefined) return;
    const next = judgeStop(stop.kind, [...stop.answers.filter((a) => a.check !== f.check.id), now], stop.built), result = next.find((x) => x.check.id === f.check.id);
    if (result && ["meets", "skipped", "noted"].includes(result.state)) {
      setToast({ say: `${f.check.ask} ${now.skip ? "Does not apply." : `${now.value != null ? sayValue(f.check, now.value) : now.answer === "yes" ? "Yes" : "No"}.${result.state === "meets" ? " That meets the rule." : ""}`}`, check: f.check.id });
      setCheck(next.find((x) => !isDone(x))?.check.id ?? "end");
    } else { setToast(null); setCheck(f.check.id); }
  }
  async function photo(f: Finding, file: File | undefined) {
    if (!file || !stop) return; setError("");
    try { const small = await shrink(file); setShots((s) => ({ ...s, [`${stop.id}${f.check.id}`]: URL.createObjectURL(small) })); await queue({ place: place.id, stop: stop.id, check: f.check.id, url: `/api/stops/${stop.id}/photo`, method: "POST", photo: small }); } catch (e) { setError((e as Error).message); }
  }
  const dated = (value: Built) => { if (!stop) return; setStops((all) => all.map((s) => (s.id === stop.id ? { ...s, built: value } : s))); void queue({ place: place.id, stop: stop.id, url: `/api/stops/${stop.id}`, method: "PATCH", json: { built: value } }); };
  const go = (id: string | null) => { if (id) window.location.hash = id; else { history.pushState(null, "", window.location.pathname); setAt(null); setToast(null); } };

  const pending = left.filter((i) => !i.error), stuck = left.filter((i) => i.error);
  const sending = <div className="sending" role="status">{pending.length > 0 && <p>{net || "Sending."} {pending.length} {pending.length === 1 ? "answer or photo" : "answers and photos"} waiting.</p>}
    {stuck.map((i) => <p key={i.key} className="bad">{i.check ? byId.get(i.check)?.ask : "Date"} was not saved: {i.error} <button type="button" onClick={async () => { await keep({ ...i, error: undefined }); void push(); }}>Try again</button> <button type="button" onClick={async () => { await drop(i.key!); setLeft(await waiting(place.id)); }}>Leave it out</button></p>)}</div>;

  if (!stop) return (
    <section aria-labelledby="stops">
      <h2 id="stops">Stops on the walk</h2>
      {sending}
      <ol className="stops">{stops.map((s) => {
        const all = judgeStop(s.kind, s.answers, s.built), done = all.filter(isDone).length, bad = all.filter((f) => f.state === "barrier" && !fixed(s.answers, f.check.id)).length, gone = all.filter((f) => f.state === "barrier").length - bad;
        return <li key={s.id}><a href={`#${s.id}`}><b>{s.name}</b><span className="bar" aria-hidden="true"><i style={{ width: `${(done / all.length) * 100}%` }} /></span><span>{done === 0 ? "Not started" : done === all.length ? "Done" : `${done} of ${all.length} answered`}{bad > 0 && <em>{bad} {bad === 1 ? "barrier" : "barriers"}</em>}{gone > 0 && ` ${gone} removed`}</span></a></li>;
      })}</ol>
      {stops.length === 0 && <p>No stops yet. Add the first one below.</p>}
      {!readOnly && <AddStop place={place.id} added={(s) => { setStops((all) => [...all, s]); setTimeout(() => go(s.id)); }} />}
    </section>
  );

  const done = found.filter(isDone).length, next = stops[stops.findIndex((s) => s.id === stop.id) + 1], bad = found.filter((f) => f.state === "barrier" && !fixed(stop.answers, f.check.id)).length;
  const mine = current && stop.answers.find((a) => a.check === current.check.id), shot = current && (shots[stop.id + current.check.id] ?? (mine?.photo ? `/api/files/${mine.photo}` : null)), decided = current && current.state !== "open";
  const fix = current?.state === "barrier" ? fixById.get(mine?.fix ?? suggestFix(current)) : undefined;
  return (
    <section aria-labelledby="stop-name" className="stop">
      <p><button type="button" className="quiet" onClick={() => go(null)}>All stops at {place.name}</button></p>
      <h2 id="stop-name" ref={head} tabIndex={-1}>{stop.name}</h2>
      <p className="dots" aria-label={`${done} of ${found.length} answered`} role="img">{found.map((f) => <i key={f.check.id} data-state={f.state} data-now={f === current || undefined} />)}</p>
      {sending}
      <p role="status" className="toast">{toast && <>{toast.say} <button type="button" onClick={() => { setCheck(toast.check); setToast(null); }}>Change</button></>}</p>

      {current && !readOnly
        ? <div className="question" key={`${current.check.id}${mine?.value ?? mine?.answer ?? ""}`}>
          <Ask check={current.check} value={mine?.value} answer={mine?.answer} onAnswer={(v) => save(current, v)} />
          {decided && <div className="verdict" data-state={current.state}>
            <Mark state={current.state} />
            <p className="says">{current.state === "ask" && current.check.unit !== "count" ? "" : current.say}</p>
            {current.state === "ask" && current.follow && mine && <YesNo label={current.follow.ask} hint={current.follow.note} name="unless" value={mine.unless} onPick={(v) => save(current, { unless: v })} />}
            {current.note && current.state !== "ask" && <p>{current.note}</p>}
            {current.state === "date" && <Pick label="When was this last built or changed?" value={stop.built} onChange={(e) => dated(e.target.value as Built)} options={built} />}
            {fix && <p>Usual fix: {fix.name.toLowerCase()}{fix.price != null && `, about ${money(fix.price * fix.quantity)}`}. You can choose another later.</p>}
            <details><summary>The rule</summary><p>{current.check.rule}</p><p>Section {current.check.ref}, <a href={sources[2010].url} target="_blank" rel="noreferrer">2010 ADA Standards</a>{current.check.oldRef && <>. Section {current.check.oldRef}, <a href={sources[1991].url} target="_blank" rel="noreferrer">1991 Standards</a></>}</p></details>
          </div>}
          <div className="extras">
            {shot && <img src={shot} alt={`Photo for: ${current.check.ask}`} />}
            <label className="button light file">{shot ? "Replace the photo" : "Add a photo"}<input type="file" accept="image/jpeg,image/png" onChange={(e) => { void photo(current, e.target.files?.[0]); e.target.value = ""; }} /></label>
            <Note key={current.check.id} value={mine?.note ?? ""} save={(note) => save(current, { note })} />
            <p role="alert" data-part="error">{error}</p>
          </div>
          <div className="row">
            {decided && isDone(current) && <button type="button" className="button" onClick={() => { setToast(null); setCheck(found.find((f) => !isDone(f))?.check.id ?? "end"); }}>{found.some((f) => !isDone(f)) ? "Next question" : "Finish this stop"}</button>}
            {current.state !== "skipped" && <button type="button" onClick={() => save(current, { skip: true })}>Does not apply here</button>}
            {decided && <button type="button" onClick={() => save(current, { clear: true })}>Clear the answer</button>}
          </div>
        </div>
        : <div className="finished">
          <p className="says">{done < found.length ? `${found.length - done} questions are still open.` : bad ? `This stop is done. ${bad} ${bad === 1 ? "barrier is" : "barriers are"} in the plan.` : "This stop is done. No barriers are left here."}</p>
          <p className="row">{next ? <button type="button" className="button" onClick={() => go(next.id)}>Next: {next.name}</button> : <button type="button" className="button" onClick={() => go(null)}>All stops</button>}{bad > 0 && <Link href="/app/barriers">See the fixes</Link>}</p>
        </div>}

      <h3>Answers at this stop</h3>
      <ul className="answers">{found.map((f) => { const a = stop.answers.find((x) => x.check === f.check.id); return (
        <li key={f.check.id}><Mark state={f.state} words={false} /><span>{f.check.ask}{a && f.state !== "open" && <b>{a.skip ? stateWords.skipped : a.value != null ? sayValue(f.check, a.value) : a.answer === "yes" ? "Yes" : "No"}</b>}{a?.note && <small>{a.note}</small>}</span>{!readOnly && <button type="button" aria-label={`${f.state === "open" ? "Answer" : "Change"}: ${f.check.ask}`} onClick={() => { setCheck(f.check.id); setToast(null); head.current?.scrollIntoView(); }}>{f.state === "open" ? "Answer" : "Change"}</button>}</li>); })}</ul>
      {!readOnly && <details className="about"><summary>Name, date and removal</summary>
        <Pick label="Last built or changed" hint="Something older that met the 1991 Standards may stay as it is." value={stop.built} onChange={(e) => dated(e.target.value as Built)} options={built} />
        <Rename stop={stop} renamed={(name) => setStops((all) => all.map((s) => (s.id === stop.id ? { ...s, name } : s)))} removed={() => { const id = stop.id; go(null); setStops((all) => all.filter((s) => s.id !== id)); }} />
      </details>}
    </section>
  );
}
const fromSent = (j: Record<string, unknown>): Partial<AnswerRow> => ({ value: (j.value as number) ?? null, answer: (j.answer as "yes") ?? null, skip: !!j.skip, unless: (j.unless as "yes") ?? null, tool: (j.tool as "tape") ?? null, note: (j.note as string) ?? "" });

function Note({ value, save }: { value: string; save: (v: string) => void }) {
  const [text, setText] = useState(value), id = "walk-note";
  return <p data-part="field" className="note"><label htmlFor={id}>Note</label><input id={id} type="text" value={text} maxLength={1000} placeholder="Where it is, what to look for" onChange={(e) => setText(e.target.value)} onBlur={() => { if (text.trim() !== value) save(text.trim()); }} /></p>;
}
function AddStop({ place, added }: { place: string; added: (s: WalkStop) => void }) {
  const [kind, setKind] = useState<Kind>("ramp"), [name, setName] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return (
    <form className="add-stop" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); try { const { stop } = await send<{ stop: WalkStop }>(`/api/places/${place}/stops`, { kind, name }); setName(""); added(stop); } catch (x) { setError((x as Error).message); } setBusy(false); }}>
      <h3>Add a stop</h3>
      <Pick label="What is it?" value={kind} onChange={(e) => setKind(e.target.value as Kind)} options={Object.entries(kinds).map(([k, v]) => [k, v.name])} />
      <p data-part="field"><label htmlFor="stop-new">Your name for it</label><input id="stop-new" type="text" value={name} maxLength={120} placeholder={kinds[kind].one} onChange={(e) => setName(e.target.value)} /></p>
      <button type="submit" disabled={busy}>Add stop</button><p role="alert" data-part="error">{error}</p>
    </form>
  );
}
function Rename({ stop, renamed, removed }: { stop: WalkStop; renamed: (n: string) => void; removed: () => void }) {
  const [name, setName] = useState(stop.name), [say, setSay] = useState(""), [sure, setSure] = useState(false);
  const act = async (f: () => Promise<void>) => { setSay(""); try { await f(); } catch (e) { setSay((e as Error).message); } };
  return <>
    <form onSubmit={(e) => { e.preventDefault(); void act(async () => { await send(`/api/stops/${stop.id}`, { name }, "PATCH"); renamed(name); setSay("Saved."); }); }}><p data-part="field"><label htmlFor="stop-rename">Name</label><input id="stop-rename" type="text" value={name} required maxLength={120} onChange={(e) => setName(e.target.value)} /></p><button type="submit">Save name</button></form>
    <p>{sure ? <>Remove {stop.name} and its {stop.answers.length} answers? <button type="button" onClick={() => void act(async () => { await send(`/api/stops/${stop.id}`, {}, "DELETE"); removed(); })}>Yes, remove it</button> <button type="button" onClick={() => setSure(false)}>Keep it</button></> : <button type="button" onClick={() => setSure(true)}>Remove this stop</button>}</p>
    <p role="status">{say}</p>
  </>;
}
