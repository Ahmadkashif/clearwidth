import { expect, test } from "vitest";
import { db } from "@/server/db";
import { openShare } from "@/server/share";
import { Browser, type Person, signUp } from "./helpers";
import { draft } from "./isolation-cases";

const tokenIn = (url: string) => url.split("/s/")[1];
async function shared() {
  const p = await signUp("Marlow");
  const id = await draft(p);
  const ask = (what: string, extra = {}) => p.ok("POST", "/api/shares", { kind: "plan", id, do: what, ...extra });
  const token = tokenIn((await ask("make")).link.url);
  return { p, id, ask, token };
}
const answer = (token: string, body = "Please fix the ramp", b = new Browser()) => b.post(`/api/shared/${token}`, { body });
const official = (token: string) => openShare<{ official_name: string }>(token, "plan", "10.9.9.9").row.official_name;

test("a visitor without an account reads the plan and comments on it", async () => {
  const { p, token } = await shared();
  expect(token).toMatch(/^[\w-]{22}$/);
  expect(official(token)).toBe("SECRET-A");
  expect((await answer(token, "The curb is too high")).status).toBe(200);
  expect(db().prepare("select body, answer from comment where workspace_id = ?").all(p.ws)).toEqual([{ body: "The curb is too high", answer: null }]);
  expect(db().prepare("select user_name, after from audit where workspace_id = ? and action = 'comment.added'").get(p.ws)).toEqual({ user_name: "A resident (by link)", after: "The curb is too high" });
});

test("a program that fills the hidden field is ignored", async () => {
  const { p, token } = await shared();
  expect((await new Browser().post(`/api/shared/${token}`, { body: "Buy now", website: "https://spam.example.com" })).status).toBe(200);
  expect(db().prepare("select count(*) n from comment where workspace_id = ?").get(p.ws)).toEqual({ n: 0 });
});

test("comments close on the day the town chose, and on an adopted plan", async () => {
  const { p, id, token } = await shared();
  await p.ok("PATCH", "/api/plan", { comments_until: "2020-01-01" });
  expect((await answer(token)).status).toBe(409);
  await p.ok("PATCH", "/api/plan", { comments_until: "2090-01-01" });
  expect((await answer(token)).status).toBe(200);
  db().prepare("update plan set adopted_at = '2026-01-01', document = '{}' where id = ?").run(id);
  const res = await answer(token);
  expect([res.status, (await res.json()).error]).toEqual([409, expect.stringContaining("adopted")]);
});

test("a member can see the same link again, though the database can't show it", async () => {
  const { ask, token } = await shared();
  expect(tokenIn((await ask("make")).link.url)).toBe(token);
  for (const t of ["share", "audit", "outbox"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(token);
});

test("switching off, renewing and ending all kill the old address", async () => {
  const { ask, token } = await shared();
  const second = tokenIn((await ask("renew")).link.url);
  expect(second).not.toBe(token);
  expect([(await answer(token)).status, (await answer(second)).status]).toEqual([404, 200]);
  expect((await ask("stop")).link).toBeNull();
  expect((await answer(second)).status).toBe(404);
  const third = tokenIn((await ask("make")).link.url);
  expect([token, second]).not.toContain(third);
  db().prepare("update share set expires_at = '2020-01-01'").run();
  expect((await answer(third)).status).toBe(404);
  expect(() => official(third)).toThrow("does not work any more");
});

test("extending keeps the address", async () => {
  const { ask, token } = await shared();
  const { link } = await ask("extend", { days: 400 });
  expect(tokenIn(link.url)).toBe(token);
  expect(new Date(link.expiresAt).getTime()).toBeGreaterThan(Date.now() + 399 * 86400_000);
});

test("a link stops when its record or workspace is deleted", async () => {
  const { p, token } = await shared();
  db().prepare("delete from plan where workspace_id = ?").run(p.ws);
  expect((await answer(token)).status).toBe(404);
  const other = await shared();
  await other.p.ok("POST", "/api/auth/organization/delete", { organizationId: other.p.ws });
  expect((await answer(other.token)).status).toBe(404);
});

test("nobody can make, stop or see a link to another workspace's record", async () => {
  const { id, token } = await shared();
  const b: Person = await signUp();
  for (const what of ["make", "renew", "extend", "stop"]) expect([what, (await b.post("/api/shares", { kind: "plan", id, do: what })).status]).toEqual([what, 404]);
  expect((await answer(token)).status).toBe(200);
});

test("only listed tables can be shared, and a link opens only its own kind", async () => {
  const { p, token } = await shared();
  for (const kind of ["file", "user", "audit"]) expect((await p.post("/api/shares", { kind, id: "x", do: "make" })).status).toBe(400);
  expect(() => openShare(token, "file", "10.9.9.8")).toThrow("does not work any more");
});

test("after the secret changes, old links work until a member asks for the link again", async () => {
  const { ask, token } = await shared();
  process.env.AUTH_SECRET = "another secret that is long enough to use";
  try {
    expect(official(token)).toBe("SECRET-A");
    const now = tokenIn((await ask("make")).link.url);
    expect(now).not.toBe(token);
    expect(official(now)).toBe("SECRET-A");
    expect(() => official(token)).toThrow();
  } finally { delete process.env.AUTH_SECRET; }
});

test("answers are limited by link, guesses by address, and other sites can't answer", async () => {
  const { token } = await shared();
  const evil = new Browser();
  evil.origin = "https://evil.example.com";
  expect((await answer(token, "Please", evil)).status).toBe(403);
  const byLink: number[] = [];
  for (let i = 0; i < 31; i++) byLink.push((await answer(token)).status);
  expect([byLink[0], byLink.at(-1)]).toEqual([200, 429]);
  const one = new Browser();
  const guesses: number[] = [];
  for (let i = 0; i < 121; i++) guesses.push((await answer("A".repeat(22), "Please", one)).status);
  expect([guesses[0], guesses.at(-1)]).toEqual([404, 429]);
});
