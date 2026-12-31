"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Check } from "@/engine/checks";
import { type Pass, pass, slopeOf, type Tool } from "@/engine/level";
import { inches, sayInches, saySlope, toDegrees, toPercent } from "@/engine/numbers";
import { YesNo } from "./fields";

export type Value = { value?: number; answer?: "yes" | "no"; tool: Tool };

/** Reads the slope with the phone itself, twice, turned end for end between. */
function PhoneLevel({ done }: { done: (percent: number) => void }) {
  const [first, setFirst] = useState<Pass | null>(null), [busy, setBusy] = useState(false), [say, setSay] = useState(""), [live, setLive] = useState<number | null>(null), [got, setGot] = useState<{ percent: number; tolerance: number } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  async function read() {
    setSay(""); setBusy(true);
    type Asks = { requestPermission?: () => Promise<string> };
    const kind = window.DeviceOrientationEvent as unknown as Asks | undefined;
    try { if (kind?.requestPermission && (await kind.requestPermission()) !== "granted") throw new Error(); } catch { setBusy(false); setSay("The phone did not allow it. Allow motion for this site in the phone's settings, or type the slope in."); return; }
    const samples: { beta: number; alpha: number | null }[] = [];
    const hear = (e: DeviceOrientationEvent) => { if (e.beta !== null) { samples.push({ beta: e.beta, alpha: e.alpha }); setLive(e.beta); } };
    window.addEventListener("deviceorientation", hear);
    const timer = setTimeout(() => {
      stop.current?.(); setBusy(false); setLive(null);
      if (!samples.length) return setSay("This device has no tilt sensor that a web page can read. Type the slope in.");
      const p = pass(samples.slice(Math.floor(samples.length / 3))); // The first part is the hand leaving the phone.
      if ("error" in p) return setSay(p.error);
      if (!first) { setFirst(p); return setSay("First reading done. Turn the phone end for end in the same spot, then read again."); }
      const s = slopeOf(first, p); setFirst(null);
      if ("error" in s) setSay(s.error); else setGot(s);
    }, 3000);
    stop.current = () => { clearTimeout(timer); window.removeEventListener("deviceorientation", hear); stop.current = null; };
  }
  return (
    <div className="phone-level">
      <p>Lay the phone flat on its back, long side along the slope. You read twice, because one reading can be off by more than a whole degree.</p>
      {got
        ? <><p className="read">{saySlope(got.percent)}, give or take {got.tolerance.toFixed(1)}</p><button type="button" className="button" onClick={() => done(got.percent)}>Use this slope</button> <button type="button" onClick={() => setGot(null)}>Read again</button></>
        : <button type="button" className="button" disabled={busy} onClick={read}>{busy ? `Reading${live === null ? "" : ` ${live.toFixed(1)}°`}, don't touch` : first ? "Second reading" : "First reading"}</button>}
      <p role="status">{say}</p>
    </div>
  );
}

const ways = [["percent", "Level, in percent"], ["degrees", "Level, in degrees"], ["ratio", "One to how many"], ["rise", "Rise and run by tape"], ["phone", "This phone"]] as const;
type Way = (typeof ways)[number][0];

/** The box for one answer: a length, slope, force, count, or yes and no. */
export function Ask({ check, value, answer, onAnswer, live = false }: { check: Check; value?: number | null; answer?: "yes" | "no" | null; onAnswer: (v: Value) => void; live?: boolean }) {
  const id = useId(), [text, setText] = useState(value == null ? "" : String(+value.toFixed(3))), [run, setRun] = useState(""), [way, setWay] = useState<Way>("percent"), [error, setError] = useState("");
  if (check.unit === "yesno") return <YesNo label={check.ask} hint={check.how} name={check.id} value={answer} onPick={(v) => onAnswer({ answer: v, tool: "look" })} />;

  const number = (t: string) => (/^\s*\d*\.?\d+\s*$|^\s*\d+\.\s*$/.test(t) ? Number(t) : null);
  function read(): { value: number; tool: Tool } | string {
    if (!text.trim()) return "Enter what you measured.";
    if (check.unit === "in") { const v = inches(text); return v === null ? `We can't read "${text}". Write 29, 29.5, 29 1/2 or 2' 5".` : v > 1200 ? "That is over 100 feet. Check the number." : { value: v, tool: "tape" }; }
    if (check.unit === "slope") {
      if (way === "rise") { const up = inches(text), along = inches(run); return up === null || !along ? "Enter how far it goes up, and over what length. Both in inches, or feet and inches." : up / along > 1 ? "That is steeper than a stair. Check the two lengths." : { value: (up / along) * 100, tool: "rise" }; }
      const v = number(text.replace(way === "ratio" ? /^\s*1\s*(:|to|in)\s*/i : /[%°]/g, ""));
      if (v === null || (way === "ratio" && v < 1)) return way === "ratio" ? "Write the second number. For 1 to 12, write 12." : "Write a number, such as 4.8.";
      const p = way === "degrees" ? (v < 45 ? toPercent(v) : 101) : way === "ratio" ? 100 / v : v;
      return p > 100 ? "That is steeper than a stair. Check the number." : { value: p, tool: way === "ratio" ? "given" : "level" };
    }
    const v = number(text);
    if (v === null || (check.unit === "count" && !Number.isInteger(v))) return check.unit === "count" ? "Write a whole number." : "Write a number.";
    return { value: v, tool: check.unit === "lb" ? "scale" : "look" };
  }
  const now = text.trim() ? read() : null, said = now && typeof now !== "string" ? (check.unit === "in" ? sayInches(now.value) : check.unit === "slope" ? `${saySlope(now.value)}, ${toDegrees(now.value).toFixed(1)}°` : null) : null;
  const unit = { in: "inches", lb: "pounds", count: "", yesno: "", slope: { percent: "%", degrees: "degrees", ratio: "", rise: "up", phone: "" }[way] }[check.unit];
  return (
    <form className="ask" onSubmit={(e) => { e.preventDefault(); const r = read(); if (typeof r === "string") setError(r); else { setError(""); onAnswer(r); } }}>
      <label htmlFor={id} className="ask-q">{check.ask}</label>
      <p id={`${id}-how`} className="how">{check.how}</p>
      {check.unit === "slope" && <p data-part="field" className="way"><label htmlFor={`${id}-way`}>Measured with</label><select id={`${id}-way`} value={way} onChange={(e) => { setWay(e.target.value as Way); setText(""); setError(""); }}>{ways.filter(([w]) => !(live && w === "phone")).map(([w, t]) => <option key={w} value={w}>{t}</option>)}</select></p>}
      {check.unit === "slope" && way === "phone"
        ? <PhoneLevel done={(percent) => onAnswer({ value: percent, tool: "phone" })} />
        : <>
          <p className="entry">
            {way === "ratio" && check.unit === "slope" && <span aria-hidden="true">1 to</span>}
            <input id={id} type="text" inputMode={check.unit === "count" ? "numeric" : "decimal"} autoComplete="off" value={text} maxLength={20} onChange={(e) => { setText(e.target.value); setError(""); }} aria-describedby={`${id}-how ${id}-said`} aria-invalid={!!error || undefined} />
            {unit && <span>{unit}</span>}
            {way === "rise" && check.unit === "slope" && <><input type="text" inputMode="decimal" autoComplete="off" value={run} maxLength={20} onChange={(e) => { setRun(e.target.value); setError(""); }} aria-label="Over what length" /><span>along</span></>}
          </p>
          {check.unit === "in" && <p className="parts" role="group" aria-label="Add part of an inch">{["1/4", "1/2", "3/4"].map((f) => <button key={f} type="button" onClick={() => { setText(`${/^\s*\d+/.exec(text)?.[0].trim() ?? ""} ${f}`.trim()); setError(""); }}>{f}</button>)}</p>}
          <p id={`${id}-said`} role="status" className="said">{said && text.trim() !== said ? said : ""}</p>
          <p role="alert" data-part="error">{error}</p>
          <button type="submit" className="button">Check it</button>
        </>}
    </form>
  );
}
