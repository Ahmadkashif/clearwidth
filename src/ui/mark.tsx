import type { State } from "@/engine/judge";
export const stateWords: Record<State, string> = { meets: "Meets the rule", barrier: "Barrier", protected: "Protected, may stay", date: "Depends on its age", close: "Too close to call", ask: "One more question", skipped: "Does not apply", open: "Not answered", noted: "Noted" };
const shape: Record<State, string> = {
  meets: "M3 8.5L6.5 12L13 4.5", barrier: "M3 3L13 13M13 3L3 13", protected: "M3 13V7Q8 1 13 7V13", date: "M8 4V8.5L11 10M8 1.5A6.5 6.5 0 1 1 7.99 1.5", close: "M2 6H14M2 10H14", ask: "M5 5.5Q5 3 8 3T11 5.5Q11 7.5 8 8V10M8 12.4V13", skipped: "M3 8H13", open: "M8 2A6 6 0 1 1 7.99 2", noted: "M3 5H13M3 8H13M3 11H9",
};
/** A drawn sign and its words, so colour never carries the meaning alone. */
export const Mark = ({ state, words = true }: { state: State; words?: boolean }) => (
  <span className="mark" data-state={state}>
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={shape[state]} fill="none" stroke="currentColor" strokeWidth={state === "barrier" ? 3.4 : 2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
    <span className={words ? undefined : "hidden"}>{stateWords[state]}</span>
  </span>
);
export const sayDay = (d: string) => new Date(d.length > 10 ? d : `${d}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
