import { type Person, upload } from "./helpers";

export const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
export const addPlace = async (p: Person, name = "SECRET-A hall", kind = "townhall") => (await p.ok("POST", "/api/places", { places: [{ name, kind, used: 4 }] })).added[0].id as string;
export const addStop = async (p: Person, kind = "ramp", place?: string) => (await p.ok("POST", `/api/places/${place ?? await addPlace(p, `SECRET-A ${Math.random()}`)}/stops`, { kind })).stop.id as string;
export const draft = async (p: Person) => { await p.ok("PATCH", "/api/plan", { official_name: "SECRET-A" }); const { db } = await import("@/server/db"); return (db().prepare("select id from plan where workspace_id = ? and adopted_at is null").get(p.ws) as { id: string }).id; };
export const linkTo = async (p: Person) => ((await p.ok("POST", "/api/shares", { kind: "plan", id: await draft(p), do: "make" })).link.url as string).split("/s/")[1];
const photo = async (p: Person) => { const id = await addStop(p), f = upload("SECRET-A.png", png); f.set("check", "ramp.slope"); return (await p.ok("POST", `/api/stops/${id}/photo`, f)).answer.photo as string; };
const comment = async (p: Person) => { const { Browser } = await import("./helpers"), { db } = await import("@/server/db"); await new Browser().ok("POST", `/api/shared/${await linkTo(p)}`, { body: "SECRET-A comment" }); return (db().prepare("select id from comment where workspace_id = ?").get(p.ws) as { id: string }).id; };

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${await photo(p)}` },
  "/api/places/[id]": { make: async (p) => `/api/places/${await addPlace(p, "SECRET-A one")}`, change: { name: "stolen" } },
  "/api/places/[id]/stops": { make: async (p) => `/api/places/${await addPlace(p, "SECRET-A two")}/stops`, change: { kind: "ramp" } },
  "/api/stops/[id]": { make: async (p) => `/api/stops/${await addStop(p)}`, change: { name: "stolen" } },
  "/api/stops/[id]/answer": { make: async (p) => `/api/stops/${await addStop(p)}/answer`, change: { check: "ramp.slope", value: 9, at: "2026-12-31T00:00:00Z" } },
  "/api/stops/[id]/photo": { make: async (p) => `/api/stops/${await addStop(p)}/photo` },
  "/api/plans/[id]/pdf": { make: async (p) => `/api/plans/${await draft(p)}/pdf` },
  "/api/plans/[id]/sheet": { make: async (p) => `/api/plans/${await draft(p)}/sheet` },
  "/api/comments/[id]": { make: async (p) => `/api/comments/${await comment(p)}`, change: { answer: "stolen" } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
