import type { Kind } from "./checks.ts";
// Planning prices. Each is what one public plan used, with its year. They are starting points to replace with local quotes, not bids.
export const priceSources = {
  eastham: { name: "Eastham, Massachusetts", year: 2022, what: "ADA self-evaluation and transition plan, building audits", url: "https://www.eastham-ma.gov/DocumentCenter/View/1570" },
  elmhurst: { name: "Elmhurst Park District, Illinois", year: 2024, what: "Courts Plus transition plan report", url: "https://epd.org/sites/default/files/pdf/Courts%20Plus%20Transition%20Plan%20Report_0.pdf" },
  miami: { name: "Miami Lakes, Florida", year: 2015, what: "ADA transition plan for sidewalks", url: "https://www.miamilakes-fl.gov/wp-content/uploads/2023/10/150915-ML-ADA-Final-Transition-Plan-Main-Report.pdf" },
  barbara: { name: "Santa Barbara, California", year: 2008, what: "ADA transition plan, Mackenzie Park", url: "https://santabarbaraca.gov/sites/default/files/documents/Government/Transition%20Plan%20Update%20Report/Technical%20Appendix%20A%20-%207%20Mackenzie%20Park.pdf" },
} as const;
export type PriceSource = keyof typeof priceSources;

export type Fix = {
  id: string; name: string;
  /** The method for the plan, one sentence. */
  method: string;
  unit: string; units: string;
  /** null: no public price found. It needs a quote. */
  price: number | null; from: PriceSource | null;
  quantity: number;
  /** The usual quantity is a guess, so the plan asks for the real size. */
  guess?: boolean;
  /** Fixes at the same stop that this one makes needless. */
  covers?: string[];
};
const f = (id: string, name: string, method: string, price: number | null, from: PriceSource | null, unit = "each", more: Partial<Fix> = {}): Fix =>
  ({ id, name, method, price, from, unit, units: unit === "each" ? "each" : `${unit}s`, quantity: 1, ...more });

export const fixes: Fix[] = [
  f("stripe-new", "Add an accessible space", "Stripe one more accessible space with its access aisle, and put up its sign.", 700, "eastham", "space with aisle and sign", { units: "spaces with aisle and sign" }),
  f("stripe-van", "Make a van space", "Restripe one accessible space and its aisle to van size, and add the van sign.", 700, "eastham", "space with aisle and sign", { units: "spaces with aisle and sign" }),
  f("restripe", "Repaint the space and aisle", "Repaint the accessible space and its aisle to the right widths.", 150, "eastham", "space or aisle", { units: "spaces and aisles", quantity: 2 }),
  f("restripe-move", "Move the accessible space", "Repaint the accessible space and aisle nearer the accessible entrance, and move the sign.", 300, "eastham", "space or aisle", { units: "spaces and aisles", quantity: 2 }),
  f("regrade-space", "Level the space and aisle", "Repave the accessible space and its aisle so they slope no more than 1:48 with no bumps, and repaint them.", 1500, "eastham", "space or aisle", { units: "spaces and aisles", quantity: 2, covers: ["restripe"] }),
  f("parking-sign", "Put up the parking sign", "Put up a sign with the wheelchair symbol, its bottom edge at least 60 inches high. Add a van accessible sign at van spaces.", 100, "eastham", "sign"),
  f("regrade-walk", "Regrade the path", "Relay the path so it slopes no more than 1:20 along, 1:48 across, with no raised edges.", 25, "eastham", "square foot", { units: "square feet", quantity: 40, guess: true, covers: ["grind"] }),
  f("widen-walk", "Widen the path", "Widen the path to at least 36 inches at every point.", 28, "barbara", "square foot", { units: "square feet", quantity: 40, guess: true }),
  f("new-walk", "Lay a firm path", "Lay a firm, stable path at least 36 inches wide, 60 inches in a play area.", 28, "barbara", "square foot", { units: "square feet", quantity: 200, guess: true, covers: ["regrade-walk", "grind", "widen-walk"] }),
  f("grind", "Grind the raised edge", "Grind or patch the raised edge until it is flush.", 160, "miami", "spot"),
  f("clear-object", "Move what is in the way", "Move the object to where it leaves the needed space.", 250, "eastham", "item"),
  f("cane", "Put a guard under it", "Fix a rail or planter under the low part, where a cane finds it before a head does.", 250, "eastham", "guard"),
  f("curb-new", "Build a curb ramp", "Build a curb ramp with a slope of 1:12 or less and a landing at the top.", 2500, "eastham", "curb ramp"),
  f("curb-rebuild", "Rebuild the curb ramp", "Rebuild the curb ramp with a slope of 1:12 or less, 36 inches wide, with a level landing.", 1250, "eastham", "curb ramp", { covers: ["grind"] }),
  f("ramp-regrade", "Regrade the ramp", "Relay the surface so it slopes no more than 1:12 along and 1:48 across.", 25, "eastham", "square foot", { units: "square feet", quantity: 60, guess: true }),
  f("ramp-rebuild", "Build a new ramp", "Build a ramp no steeper than 1:12, with landings and handrails on both sides.", 18000, "barbara", "ramp", { covers: ["ramp-regrade", "landing", "handrails", "rail-ends", "ramp-curb"] }),
  f("landing", "Level the landing", "Relay the landing so it is 60 inches long and slopes no more than 1:48.", 25, "eastham", "square foot", { units: "square feet", quantity: 25, guess: true }),
  f("handrails", "Fit handrails", "Fit continuous handrails on both sides, 34 to 38 inches high.", 50, "eastham", "foot", { units: "feet", quantity: 30, guess: true, covers: ["rail-ends"] }),
  f("rail-ends", "Extend the handrails", "Extend the handrails 12 inches past the top and bottom, turned back to the wall or post.", 50, "eastham", "end", { units: "ends", quantity: 4 }),
  f("ramp-curb", "Add an edge curb", "Add a curb at least 4 inches high, or a low rail, along each open side of the ramp.", null, null, "foot", { units: "feet", quantity: 1 }),
  f("grate", "Close the gap", "Fill the gap or change the grate so no opening is wider than 1/2 inch.", null, null, "spot"),
  f("entry-sign", "Point to the accessible entrance", "Put a sign at this entrance that points to the accessible one.", 100, "eastham", "sign"),
  f("hinges", "Fit swing-clear hinges", "Fit offset hinges that swing the door out of the opening.", 1250, "barbara", "door"),
  f("widen-door", "Widen the doorway", "Enlarge the opening and fit a wider door, at least 32 inches clear.", 3500, "barbara", "door", { covers: ["hinges", "lever"] }),
  f("threshold", "Replace the threshold", "Fit a threshold no higher than 1/2 inch with sloped edges.", 250, "eastham", "threshold"),
  f("door-landing", "Level the ground at the door", "Relay the ground in front of the door so it slopes no more than 1:48.", 1000, "eastham", "landing"),
  f("door-opener", "Fit an automatic opener", "Fit a power door opener with push buttons.", 2500, "eastham", "door", { covers: ["closer"] }),
  f("lever", "Fit a lever handle", "Replace the handle with a lever, push bar or U-shaped pull.", 390, "barbara", "door"),
  f("closer", "Adjust the door closer", "Adjust the closer until the door opens with 5 pounds or less.", 50, "eastham", "door"),
  f("tactile-sign", "Put up a raised-letter sign", "Put a sign with raised letters and Braille on the wall by the handle, its letters 48 to 60 inches high.", 100, "eastham", "sign"),
  f("fix-mat", "Fasten the mat", "Fasten the mat or carpet edge down, or take it away.", 100, "barbara", "mat"),
  f("lower-control", "Move it within reach", "Move it to between 15 and 48 inches high, and make it work without a tight grip.", 250, "eastham", "item"),
  f("level-pad", "Make a level place to stop", "Level a clear space of 30 by 48 inches beside it.", 1000, "eastham", "space"),
  f("counter", "Lower part of the counter", "Lower a part of the counter at least 36 inches long to 36 inches high or less.", 3000, "eastham", "counter"),
  f("counter-shelf", "Lower a short counter", "Lower a 36 inch wide part of a small reception counter to 36 inches high or less.", 750, "eastham", "counter"),
  f("restroom-remodel", "Remodel the restroom", "Enlarge and refit the restroom so there is 60 inches at the toilet and room to turn.", 32000, "barbara", "restroom", { covers: ["move-toilet", "seat", "grab-bar", "flush", "dispenser", "sink", "pipes", "mirror", "hook", "door-opener", "clear-object", "hinges", "widen-door"] }),
  f("move-toilet", "Move the toilet", "Reposition the toilet so its middle is 16 to 18 inches from the side wall.", 1500, "eastham", "toilet", { covers: ["seat"] }),
  f("seat", "Change the seat height", "Fit a toilet or seat that is 17 to 19 inches high.", null, null, "toilet"),
  f("grab-bar", "Fit grab bars", "Fit grab bars at the side and rear, 33 to 36 inches high, the side one reaching 54 inches from the back wall.", 50, "eastham", "bar"),
  f("flush", "Move the flush control", "Move the flush control to the open side, or fit an automatic one.", 1000, "eastham", "toilet"),
  f("dispenser", "Move the dispenser", "Move the dispenser to between 15 and 48 inches high, and the toilet paper 7 to 9 inches in front of the toilet.", 50, "eastham", "dispenser"),
  f("sink", "Change the sink", "Fit a sink no higher than 34 inches with open knee space.", 500, "eastham", "sink", { covers: ["pipes"] }),
  f("pipes", "Cover the pipes", "Wrap or cover the pipes under the sink.", 50, "eastham", "sink"),
  f("faucet", "Change the faucet", "Fit a lever or automatic faucet.", null, null, "sink"),
  f("stall-door", "Fix the stall door", "Fit a self-closing hinge, a pull on both sides and a lock that works with a closed fist.", 150, "barbara", "door"),
  f("urinal", "Lower a urinal", "Refit one urinal with its rim no higher than 17 inches.", 3800, "barbara", "urinal"),
  f("mirror", "Lower the mirror", "Lower the mirror so its bottom edge is no higher than 40 inches.", 50, "eastham", "mirror"),
  f("hook", "Add a lower coat hook", "Add a coat hook no higher than 48 inches.", 50, "eastham", "hook"),
  f("fountain", "Replace the fountain", "Replace it with a two-height fountain with knee space under the low side.", 2875, "elmhurst", "fountain"),
  f("stairs-rebuild", "Rebuild the steps", "Rebuild the steps with even heights and closed backs.", 4000, "barbara", "flight", { covers: ["handrails"] }),
  f("listening", "Get a listening system", "Buy a portable assistive listening system.", 1500, "barbara", "system"),
  f("kitchen-sink", "Change the kitchen sink", "Fit a sink no higher than 34 inches with open knee space.", 500, "eastham", "sink"),
  f("cooktop", "Change the cooktop", "Fit a cooktop with knee space and controls at the front or side.", 750, "eastham", "cooktop"),
  f("table", "Add an accessible table", "Provide a table 28 to 34 inches high with an open end for a wheelchair.", 500, "barbara", "table"),
  f("play-surface", "Replace the play surface", "Replace the loose surface with one tested to ASTM F1951.", null, null, "square foot", { units: "square feet", quantity: 1 }),
  f("play-ramp", "Ramp over the edge", "Fit a ramp over the play area's edge.", null, null, "ramp"),
  f("play-item", "Add ground-level play", "Add ground-level play pieces on the firm surface.", null, null, "piece"),
  f("quote", "Ask a professional", "Have an architect or contractor design and price this.", null, null, "job"),
];
export const fixById = new Map(fixes.map((x) => [x.id, x]));

/** The order the Department of Justice lists for a path of travel: getting in, getting to the service, restrooms, then the rest. */
export const stage = (kind: Kind): 1 | 2 | 3 | 4 =>
  ["parking", "route", "ramp", "curb", "entrance"].includes(kind) ? 1 : kind === "restroom" ? 3 : ["fountain", "tables", "kitchen", "stairs"].includes(kind) ? 4 : 2;
