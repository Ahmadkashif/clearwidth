"use client";
import { type PointerEvent, useRef, useState } from "react";
import { byId } from "@/engine/checks";
import { fixById } from "@/engine/fixes";
import { judge } from "@/engine/judge";
import { money, saySlope } from "@/engine/numbers";
import { Mark } from "@/ui/mark";

const IN = 3.4, RUN = 240, X1 = 962, GROUND = 500, X0 = X1 - RUN * IN;
/** A ramp seen from the side, drawn to scale. Lift the door end and the real check answers. */
export function RampScene() {
  const [rise, setRise] = useState(26), svg = useRef<SVGSVGElement>(null), drag = useRef(false);
  const slope = (rise / RUN) * 100, top = GROUND - rise * IN, deg = -(Math.atan(rise / RUN) * 180) / Math.PI;
  const f = judge(byId.get("ramp.slope")!, new Map([["ramp.slope", { check: "ramp.slope", value: slope, unless: "no" as const }]]), "after"), ok = f.state === "meets", fix = fixById.get("ramp-regrade")!;
  const move = (e: PointerEvent) => { if (!drag.current || !svg.current) return; const m = svg.current.getScreenCTM()!, y = (e.clientY - m.f) / m.d; setRise(Math.max(8, Math.min(30, Math.round(((GROUND - y) / IN) * 2) / 2))); };
  const px = 720, py = GROUND - ((px - X0) / (RUN * IN)) * rise * IN;
  return (
    <div className="scene">
      <svg ref={svg} viewBox="0 0 1280 580" preserveAspectRatio="xMaxYMax slice" role="img" aria-label={`A ramp to a door, 20 feet long and ${rise} inches high. A person in a wheelchair is on it.`} onPointerMove={move} onPointerUp={() => { drag.current = false; }} onPointerLeave={() => { drag.current = false; }}>
        <defs><filter id="spray" x="-10%" y="-40%" width="120%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" /><feDisplacementMap in="SourceGraphic" scale="5" /></filter></defs>
        <rect x={X1} width={1280 - X1} height="580" className="wall" />
        {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${X1} ${20 + i * 40}H1280`} className="course" />)}
        <g transform={`translate(0 ${top})`}>
          <rect x="1040" y="-284" width="146" height="284" className="frame" /><rect x="1052" y="-272" width="122" height="272" className="door" /><rect x="1068" y="-246" width="90" height="120" className="glass" /><rect x="1150" y="-122" width="13" height="7" className="lever" />
        </g>
        <path d={`M0 ${GROUND}H1280V580H0Z`} className="ground" />
        <path d={`M${X0} ${GROUND}L${X1} ${top}H1280V${GROUND}Z`} className="ramp" />
        <g className="paint" filter="url(#spray)">
          <path d={`M${X0 + 8} ${GROUND + 26}H${X1 - 8}M${X0 + 22} ${GROUND + 17}L${X0 + 8} ${GROUND + 26}L${X0 + 22} ${GROUND + 35}M${X1 - 22} ${GROUND + 17}L${X1 - 8} ${GROUND + 26}L${X1 - 22} ${GROUND + 35}`} />
          {!ok && <path d={`M${X0 + 350} ${GROUND + 12}l34 34m0 -34l-34 34`} strokeWidth="9" />}
        </g>
        <text x={X0 + 560} y={GROUND + 64} className="paint-text">20 feet</text>
        <text x={X1 + 74} y={Math.min(GROUND - 14, top + (rise * IN) / 2 + 12)} className="paint-text">{rise} in</text>
        <g transform={`translate(${px} ${py}) rotate(${deg})`} className="person">
          <path d="M-46 -112H-32L-22 -56H24L38 -10H54" className="line" /><circle cx="-14" cy="-40" r="40" className="wheel" /><circle cx="46" cy="-10" r="9" className="wheel" />
          <path d="M-14 -64L-4 -122" className="body" /><path d="M-14 -62H30L40 -18H56" className="leg" /><path d="M-4 -114L22 -86L20 -66" className="arm" /><circle cx="6" cy="-150" r="17" className="head" />
        </g>
        <g className="grip" transform={`translate(${X1} ${top})`} onPointerDown={(e) => { drag.current = true; (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture?.(e.pointerId); }}><circle r="34" fill="transparent" /><circle r="17" /><path d="M0 -9L-5 -3H5ZM0 9L-5 3H5Z" /></g>
      </svg>
      <div className="readout">
        <p className="slide"><label htmlFor="rise">Lift the door end of the ramp</label><input id="rise" type="range" min={8} max={30} step={0.5} value={rise} onChange={(e) => setRise(Number(e.target.value))} aria-valuetext={`${rise} inches, ${saySlope(slope)}`} /></p>
        <p className="slope" aria-live="polite"><b>{saySlope(slope)}</b><Mark state={f.state} /></p>
        <p>{ok ? "No steeper than 1:12, the limit for a ramp. Nothing goes in the plan." : `${f.say} In the plan: ${fix.name.toLowerCase()}, ${fix.price == null ? "needs a quote" : `about ${money(fix.price * fix.quantity)}`}.`} <small>Section {f.check.ref}</small></p>
      </div>
    </div>
  );
}
