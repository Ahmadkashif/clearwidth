import { readFileSync } from "node:fs";
import { join } from "node:path";
import { byId, checksFor, kinds } from "../engine/checks.ts";
import { buildPlan, grievanceText, noticeText, type PlanDocument, type Settings } from "../engine/plan.ts";
import { placeKinds } from "../engine/places.ts";
import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import { saveFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import { dayOf } from "../server/zone.ts";
import { fine, type Walk, walks } from "./sample.ts";
import { loadPlaces, type Place, type Reading, type Stop } from "./walk.ts";

const DAY = 86400_000;
/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const at = (days: number, minutes = 0) => new Date(Date.now() - days * DAY + minutes * 60_000).toISOString(), date = (days: number) => dayOf({ id }, at(days)), year = +date(0).slice(0, 4);
  const DANA = "Dana Whitlock", PAT = "Pat Okafor", lines: [string, string, string, string, unknown?, unknown?][] = [];
  const say = (when: string, who: string, action: string, subject: string, before?: unknown, after?: unknown) => lines.push([when, who, action, subject, before, after]);
  const photo = async (name: string) => (await saveFile(id, null, { name: `${name}.png`, bytes: readFileSync(join(process.cwd(), "src/product/sample", `${name}.png`)) })).id;
  const reading = (stop: Stop, check: string) => data.list<Reading>("reading", { where: { stop_id: stop.id, check_id: check } })[0];
  const stopOf = (place: Place, kind: string) => data.list<Stop>("stop", { where: { place_id: place.id, kind }, order: "sort" })[0];

  const settings: Settings = {
    official_name: DANA, official_title: "Town Administrator", official_contact: "555-0142, ada@example.com", budget: 25000, start_year: year, add_percent: 0,
    staff_50: "yes", streets: "yes", streets_note: "The town has 41 street corners with sidewalks. 27 have curb ramps. The highway crew builds four a year when streets are repaved, starting with the corners near Town Hall, the library and the school.",
    coordinator: `${PAT}, Building Inspector, 12 Main Street, 555-0143`, grievance: "", notice: "", alternate: "Large print and audio on request from the town clerk.",
    public_note: "The draft was on the town website and at the library desk for 30 days. We wrote to the county independent living center and held an open meeting at Town Hall.", inspect_at: "Town clerk's office, 12 Main Street, weekdays 9 to 4, and the library desk.", comments_until: null,
  };
  settings.notice = noticeText("The Town of Marlow Falls", settings.coordinator); settings.grievance = grievanceText(settings.coordinator);

  const places: Place[] = [];
  const walk = (w: Walk) => {
    const place = data.insert<Place>("place", { name: w.name, address: w.address, kind: w.kind, used: w.used, created_at: at(w.ago + 1, places.length) });
    say(at(w.ago + 1, places.length), DANA, "place.added", w.name); places.push(place);
    let minute = 0, found = 0;
    placeKinds[w.kind].stops.forEach(([kind, name], sort) => {
      const stop = data.insert<Stop>("stop", { place_id: place.id, kind, name: name ?? kinds[kind].one, built: w.built ?? "unknown", sort });
      for (const c of checksFor(kind)) {
        const b = c.id in w.bad ? w.bad[c.id] : fine(c);
        if (b === null) continue;
        const { v, unless, note, tool } = typeof b === "object" ? { unless: null, note: "", tool: undefined, ...b } : { v: b, unless: null, note: "", tool: undefined };
        data.insert("reading", { stop_id: stop.id, check_id: c.id, value: typeof v === "number" ? v : null, answer: typeof v === "string" ? v : null, unless_answer: unless, note, tool: tool ?? { slope: "level", in: "tape", lb: "scale", count: "look", yesno: "look" }[c.unit], by_name: PAT, at: at(w.ago, ++minute) });
        if (c.id in w.bad) found++;
      }
    });
    say(at(w.ago, minute + 1), PAT, "place.walked", `${w.name}, ${minute} answers, ${found} to look at`);
    return place;
  };

  // Last year's plan covered two buildings. It was adopted, and some of its work is done.
  walk(walks[0]); walk(walks[1]);
  const [hall, library] = places, counterStop = stopOf(hall, "counter"), counterPhoto = await photo("counter");
  data.update("reading", reading(counterStop, "counter.height").id, { photo_id: counterPhoto });
  const comments = [
    { name: "Robin Teller", place: "Library", body: "My chair does not fit between the new book shelves near the window. I have to ask someone to get books for me.", days: 300, answer: "Thank you. The shelves will move this summer, before the bigger jobs.", by: DANA },
    { name: "", place: "Town Hall", body: "The clerk can't see me over the counter. A lower part would help.", days: 296, answer: "It is in the plan. Until then the clerk will come round to the front and bring a clipboard.", by: DANA },
  ];
  const town = "Town of Marlow Falls", first: PlanDocument = buildPlan({ town, made: date(280), places: loadPlaces(data), settings, prices: {}, comments: comments.map((c) => ({ name: c.name, place: c.place, body: c.body, created_at: at(c.days), answer: c.answer, answered_by: c.by })), adopted: { on: date(280), by: DANA } });
  const adopted = data.insert<{ id: string }>("plan", { ...settings, comments_until: date(285), created_at: at(329), adopted_at: at(280), adopted_on: date(280), adopted_by: DANA, document: JSON.stringify(first) });
  for (const c of comments) {
    data.insert("comment", { plan_id: adopted.id, name: c.name, place: c.place, body: c.body, answer: c.answer, answered_by: c.by, answered_at: at(c.days - 2), created_at: at(c.days) });
    say(at(c.days), c.name || "A resident", "comment.added", c.place, undefined, c.body); say(at(c.days - 2), DANA, "comment.answered", c.name || "A resident", undefined, c.answer);
  }
  say(at(280), DANA, "plan.adopted", `Adopted by ${DANA}`);
  for (const [place, kind, check, days, note] of [[hall, "parking", "parking.sign", 250, "Two signs set at 62 inches by the highway crew."], [hall, "restroom", "restroom.pipes", 248, "Pipe covers fitted under both sinks."], [library, "hall", "hall.width", 210, "Shelves moved. The way through is now 40 inches."], [library, "tables", "tables.height", 205, "One table raised to 29 inches."]] as const) {
    const stop = stopOf(place, kind); data.update("reading", reading(stop, check).id, { done_on: date(days), done_note: note });
    say(at(days), PAT, "barrier.done", `${place.name}, ${stop.name}: ${byId.get(check)!.ask}`, undefined, note);
  }

  // This year the walk goes on to three more places, and the next draft is out for comment.
  walk(walks[2]); walk(walks[3]); walk(walks[4]);
  const [, , senior, park] = places;
  data.update("reading", reading(data.list<Stop>("stop", { where: { place_id: park.id, kind: "route" }, order: "sort" })[0], "route.lip").id, { photo_id: await photo("path") });
  data.update("reading", reading(stopOf(senior, "entrance"), "entrance.stepfree").id, { photo_id: await photo("ramp"), quantity: 1, price: 21500 });
  say(at(28), DANA, "barrier.decided", `${senior.name}, Main entrance: ${byId.get("entrance.stepfree")!.ask}`, "price: not set", "price: 21500");
  data.update("reading", reading(stopOf(park, "fountain"), "fountain.spout").id, { other_way: "The bottle filler in the restroom building is reachable and open the same hours." });
  data.insert("price", { fix_id: "lever", price: 185, source: "Quote, Tri County Lock (sample)", created_at: at(27) }); say(at(27), DANA, "price.changed", "Lever handle", "planning price", 185);
  data.insert("price", { fix_id: "parking-sign", price: 140, source: "Our highway crew (sample)", created_at: at(27, 4) }); say(at(27, 4), DANA, "price.changed", "Parking sign", "planning price", 140);
  const draft = data.insert<{ id: string }>("plan", { ...settings, start_year: year + 1, public_note: "", comments_until: date(-30), created_at: at(26) });
  say(at(26), DANA, "plan.changed", "First year and yearly budget");
  data.insert("comment", { plan_id: draft.id, name: "Lee Marsh", place: "Riverside Park", body: "I can get to the picnic tables only when the ground is dry. Please put the path to the tables first.", created_at: at(3), answer: null });
  say(at(3), "Lee Marsh", "comment.added", "Riverside Park", undefined, "I can get to the picnic tables only when the ground is dry. Please put the path to the tables first.");

  db().prepare("update organization set name = ? where id = ? and exists (select 1 from workspace where id = organization.id and sample = 1)").run(town, id);
  db().prepare("update audit set at = ? where workspace_id = ?").run(at(340), id);
  for (const [when, userName, action, subject, before, after] of lines.sort((a, b) => a[0].localeCompare(b[0]))) {
    record({ workspaceId: id, userId: null, userName }, action, subject, before, after);
    db().prepare("update audit set at = ? where id = (select max(id) from audit where workspace_id = ?)").run(when, id);
  }
}
