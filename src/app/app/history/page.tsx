import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
import { sayDay } from "@/ui/mark";
export const metadata: Metadata = { title: "History" };

const words: Record<string, string> = {
  "workspace.zone": "changed the time zone", "place.added": "added a place", "place.changed": "changed a place", "place.deleted": "deleted a place", "place.walked": "walked a place", "stop.added": "added a stop", "stop.renamed": "renamed a stop", "stop.dated": "set when a stop was built", "stop.deleted": "removed a stop",
  "answer.given": "answered", "answer.changed": "changed an answer", "note.changed": "changed a note", "photo.added": "added a photo", "barrier.done": "marked a barrier as fixed", "barrier.decided": "decided about a barrier", "price.changed": "changed a price", "plan.changed": "changed the plan", "plan.adopted": "adopted the plan", "comment.added": "commented", "comment.answered": "answered a comment", "comment.deleted": "deleted a comment",
};
const say = (v: string | null) => (v ? (v.length > 240 ? `${v.slice(0, 240)}...` : v) : "nothing");
export default async function Page() {
  const ws = await pageWorkspace(), rows = history(ws.id, { count: 200 }).map((h) => ({ ...h, day: dayOf(ws, h.at) })), days = [...new Set(rows.map((h) => h.day))];
  return (
    <>
      <h1>History</h1>
      <p>Who changed what, newest first. This page shows the last 200 changes. The export holds all of them.</p>
      {days.map((d) => <section key={d} className="day"><h2>{sayDay(d)}</h2><ul>{rows.filter((h) => h.day === d).map((h) => <li key={h.id}><b>{h.user_name}</b> {words[h.action] ?? h.action.replace(/[._]/g, " ")}{h.subject && `: ${h.subject}`}{(h.before || h.after) && <small>{h.before ? `From ${say(h.before)} to ${say(h.after)}` : say(h.after)}</small>}</li>)}</ul></section>)}
    </>
  );
}
