import type { Kind } from "./checks.ts";
// Kinds of place, and the stops a walk through one usually has. The person adds, removes and renames them.
type Start = [Kind, string?][];
const lot: Start = [["parking"], ["route", "Path from the parking lot"]];
const building: Start = [...lot, ["entrance"], ["hall"], ["restroom"]];
export const placeKinds = {
  townhall: { name: "Town hall", stops: [...building, ["counter"], ["meeting"], ["fountain"], ["controls"]] as Start, match: /town hall|city hall|village hall|municipal (building|center)|annex|clerk|court/ },
  library: { name: "Library", stops: [...building, ["counter", "Desk"], ["tables", "Reading tables"], ["fountain"], ["controls"]] as Start, match: /library/ },
  police: { name: "Police station", stops: [...building, ["counter", "Front desk"], ["controls"]] as Start, match: /police|public safety|sheriff/ },
  fire: { name: "Fire station", stops: [...building, ["controls"]] as Start, match: /fire|ambulance|rescue|ems\b/ },
  senior: { name: "Senior center", stops: [...building, ["meeting", "Activity room"], ["kitchen"], ["tables", "Dining tables"], ["fountain"]] as Start, match: /senior|council on aging|elder/ },
  community: { name: "Community center", stops: [...building, ["meeting", "Hall"], ["kitchen"], ["fountain"]] as Start, match: /community|recreation center|rec center|grange|civic/ },
  works: { name: "Public works", stops: [...building, ["counter"]] as Start, match: /public works|dpw|highway|garage|water department|treatment|sewer/ },
  transfer: { name: "Transfer station", stops: [["route", "Path to the drop-off"], ["controls", "Bins and payment box"], ["counter", "Attendant's window"]] as Start, match: /transfer|recycl|landfill|dump/ },
  museum: { name: "Museum or historic house", stops: [...building, ["stairs"], ["controls", "Displays"]] as Start, match: /museum|historic|schoolhouse|windmill|lighthouse/ },
  school: { name: "School", stops: [...building, ["door", "Classroom door"], ["fountain"], ["play"]] as Start, match: /school|academy|kindergarten/ },
  park: { name: "Park", stops: [...lot, ["restroom"], ["tables", "Picnic tables"], ["fountain"], ["play"]] as Start, match: /park\b|green|common|garden|preserve|trail/ },
  playground: { name: "Playground", stops: [["route", "Path to the playground"], ["play"], ["tables", "Benches and tables"]] as Start, match: /playground|tot lot|splash/ },
  field: { name: "Sports field", stops: [...lot, ["tables", "Seating and tables"], ["restroom"]] as Start, match: /field|ball|diamond|soccer|tennis|court|stadium|rink/ },
  beach: { name: "Beach or landing", stops: [...lot, ["restroom"], ["ramp", "Ramp to the beach"], ["controls", "Payment box"]] as Start, match: /beach|landing|pond|lake|harbor|harbour|dock|pier|boat/ },
  restrooms: { name: "Restroom building", stops: [["route"], ["restroom"]] as Start, match: /restroom|bath ?house|toilet|comfort station/ },
  lot: { name: "Parking lot", stops: [["parking"], ["route", "Path to the street"]] as Start, match: /parking|\blot\b|garage/ },
  sidewalk: { name: "Sidewalk", stops: [["route", "Sidewalk"], ["curb", "Curb ramp"]] as Start, match: /sidewalk|street|\bst\b|avenue|\bave\b|road|\brd\b|crosswalk|corner/ },
  cemetery: { name: "Cemetery", stops: [["parking"], ["route", "Main path"]] as Start, match: /cemetery|burial/ },
  other: { name: "Something else", stops: [...building] as Start, match: /^$/ },
} as const;
export type PlaceKind = keyof typeof placeKinds;
export const uses = {
  4: { name: "Every day", say: "used every day" }, 3: { name: "Every week", say: "used every week" }, 2: { name: "Part of the year", say: "used part of the year" }, 1: { name: "Now and then", say: "used now and then" },
} as const;
export type Use = keyof typeof uses;

/** Order matters: "Fire House Museum" is a museum, "Beachgrounds Park" a park, "Library parking lot" a lot. */
const order: PlaceKind[] = ["playground", "restrooms", "cemetery", "museum", "library", "senior", "townhall", "police", "transfer", "field", "park", "beach", "fire", "school", "works", "community", "lot", "sidewalk"];
export function guessKind(name: string): PlaceKind {
  const n = name.toLowerCase();
  if (/parking (lot|area)$/.test(n)) return "lot";
  if (/tennis|ball ?court|pickleball/.test(n)) return "field";
  return order.find((k) => placeKinds[k].match.test(n)) ?? "other";
}
const everyDay: PlaceKind[] = ["townhall", "library", "police", "senior", "school", "sidewalk"];
export const guessUse = (k: PlaceKind): Use => (everyDay.includes(k) ? 4 : ["beach", "cemetery", "museum"].includes(k) ? 2 : 3);

/** One place on each line. Bullets, numbers and an address after a comma are fine. */
export function readPlaces(text: string): { name: string; address: string; kind: PlaceKind; used: Use }[] {
  const seen = new Set<string>(), out = [];
  for (const line of text.split(/\r?\n/)) {
    const clean = line.replace(/^\s*(?:[-*•♦]|\d+[.)])\s*/, "").replace(/\t+/g, ", ").trim();
    if (!clean) continue;
    const [name, ...rest] = clean.split(","), n = name.replace(/^"|"$/g, "").trim().slice(0, 120);
    if (!n || seen.has(n.toLowerCase()) || /^(name|place|building|facility|site)s?$/i.test(n)) continue;
    seen.add(n.toLowerCase());
    const kind = guessKind(n);
    out.push({ name: n, address: rest.join(",").replace(/"/g, "").trim().slice(0, 200), kind, used: guessUse(kind) });
  }
  return out;
}
