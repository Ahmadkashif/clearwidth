import { expect, type Page, test } from "@playwright/test";
import { type Kind, kinds } from "../../src/engine/checks.ts";
import { type Answer, isDone, judgeStop } from "../../src/engine/judge.ts";
import { placeKinds } from "../../src/engine/places.ts";
import { fine } from "../../src/product/sample.ts";
import { readPdf, readSheet } from "../read.ts";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each test has its own address, so the sign-up limit does not stop the tests.
let address = 0;
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${info.project.name === "phone" ? 2 : 1}.${info.workerIndex}.${++address}` }); });
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
};
const addPlaces = async (page: Page, list: string) => {
  await page.getByLabel("Your buildings, parks, lots and sidewalks").fill(list);
  await page.getByRole("button", { name: "Check the list" }).click();
  await page.getByRole("button", { name: /^Add \d+ place/ }).click();
};
const box = (page: Page) => page.locator(".ask input").first();
const measure = async (page: Page, v: string) => { await box(page).fill(v); await page.getByRole("button", { name: "Check it" }).click(); };
const saved = (page: Page) => expect(page.locator(".sending")).toBeEmpty();
const bytes = async (page: Page, click: () => Promise<void>) => { const w = page.waitForEvent("download"); await click(); const d = await w, parts: Buffer[] = []; for await (const c of await d.createReadStream()) parts.push(c as Buffer); return { name: d.suggestedFilename(), data: Buffer.concat(parts) }; };

test("a small town walks, prices, asks the public and adopts", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const errors = watch(page), email = await signUp(page, "Dana", "Alder Mills");
  await checkPage(page);
  await addPlaces(page, "Village Hall, 1 Main Street");
  await page.waitForURL("**/app/places/**");
  await expect(page.getByRole("heading", { name: "Village Hall", level: 1 })).toBeVisible();
  await checkPage(page);

  // Keep one stop, the service counter, and answer it.
  const stops = placeKinds.townhall.stops.length;
  await expect(page.locator(".stops li")).toHaveCount(stops);
  for (let i = stops; i > 1; i--) {
    await page.locator(".stops a", { hasNotText: "Service counter" }).first().click();
    await page.getByText("Name, date and removal").click();
    await page.getByRole("button", { name: "Remove this stop" }).click();
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await expect(page.locator(".stops li")).toHaveCount(i - 1);
  }
  await page.getByRole("link", { name: /Service counter/ }).click();
  await measure(page, "forty");
  await expect(page.getByText("We can't read \"forty\"")).toBeVisible();
  await measure(page, "3' 6\"");
  // Its age isn't known, and the 1991 rule allowed a second counter close by. So that is asked before it counts.
  await expect(page.locator(".verdict[data-state=ask]")).toContainText("Is there a second counter close by");
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(page.locator(".verdict[data-state=barrier]")).toBeVisible();
  await expect(page.getByText("The counter is 42 inches high")).toBeVisible();
  await page.getByLabel("Note").fill("Clerk's window");
  await page.getByLabel("Add a photo").setInputFiles("src/product/sample/counter.png");
  await expect(page.getByRole("img", { name: /^Photo for/ })).toBeVisible();
  await saved(page);
  await checkPage(page);
  await page.getByRole("button", { name: "Next question" }).click();

  // The signal drops in the middle of the walk. The answers wait, and go when it is back.
  await page.context().setOffline(true);
  await measure(page, "40");
  await expect(page.getByText(/No signal.*waiting/)).toBeVisible();
  await page.context().setOffline(false);
  await saved(page);
  while (await page.locator(".question").count()) { if (await page.locator(".question .yesno").count()) await page.getByRole("button", { name: "Yes", exact: true }).click(); else await measure(page, "60"); }
  await expect(page.getByText("This stop is done. 1 barrier is in the plan.")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByText("This stop is done. 1 barrier is in the plan.")).toBeVisible();

  // The fix, its price and its year.
  await page.getByRole("link", { name: "See the fixes" }).click();
  await expect(page.getByText("Clerk's window")).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Change fix, size or year" }).click();
  await page.getByLabel("Your price for").fill("$4,200");
  await checkPage(page);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".job-head .cost")).toContainText("$4,200");
  await page.getByRole("button", { name: "Handle it another way" }).click();
  await page.getByLabel("How will people get the same service?").fill("The clerk comes out to the table.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Put it back on the list" }).click();
  await expect(page.locator(".job-head .cost")).toContainText("$4,200");

  // What the rule asks for.
  await page.goto("/app/plan");
  await expect(page.getByText(/^Not yet\./)).toBeVisible();
  await page.getByLabel("Yearly budget, in dollars").fill("6,000");
  await page.getByRole("button", { name: "Work out the years" }).click();
  await expect(page.getByText("Saved. The years below are new.")).toBeVisible();
  const people = page.locator("#people");
  await people.getByLabel("Official responsible for the plan").fill("Dana Reed");
  await people.getByLabel("Title").fill("Clerk");
  await people.getByLabel("Phone or email to print").fill("555-0119");
  await people.getByLabel("Does the town have 50").selectOption("yes");
  await people.getByLabel("ADA coordinator").fill("Dana Reed, Village Hall, 555-0119");
  await people.getByRole("button", { name: "Start from our wording", exact: true }).click();
  await people.getByRole("button", { name: "Start from our wording for the notice" }).click();
  await people.getByRole("button", { name: "Save" }).click();
  await expect(people.getByText("Saved.")).toBeVisible();
  const streets = page.locator("#streets");
  await streets.getByLabel("Is the town in charge").selectOption("yes");
  await streets.getByLabel("Curb ramps along your streets").fill("Six corners, two with ramps. One a year, by the school first.");
  await streets.getByRole("button", { name: "Save" }).click();
  await expect(streets.getByText("Saved.")).toBeVisible();

  // Someone in the town reads the draft on their own device and comments.
  await page.getByRole("button", { name: "Make a link" }).click();
  const url = await page.locator("code").innerText();
  const other = await browser.newContext({ viewport: page.viewportSize() }), visitor = await other.newPage();
  const res = await visitor.goto(url);
  expect(res!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(visitor.getByText("The counter is 42 inches high")).toBeVisible();
  await expect(visitor.locator("img")).toHaveCount(0);
  await checkPage(visitor);
  await visitor.getByLabel("Your comment").fill("I can't see over the counter.");
  await visitor.getByLabel("Which place is it about?").selectOption("Village Hall");
  await visitor.getByRole("button", { name: "Send comment" }).click();
  await expect(visitor.getByText("Your comment went to the town")).toBeVisible();
  await page.reload();
  const pub = page.locator("#public");
  await pub.getByLabel("Your answer").fill("We will lower it next year.");
  await pub.getByRole("button", { name: "Save answer" }).click();
  await expect(pub.getByText("Dana:")).toBeVisible();
  await pub.getByLabel("How you asked the public").fill("A notice at the hall and a letter to the county disability council.");
  await pub.getByLabel("Where anyone can read the plan").fill("Village Hall, weekdays 9 to 4");
  await pub.getByRole("button", { name: "Save", exact: true }).click();
  await expect(pub.getByText("Saved.")).toBeVisible();
  await checkPage(page);

  await page.reload();
  await page.getByLabel("Full name of the person who adopts it").fill("Dana Reed");
  await page.getByLabel("I have read the plan").check();
  await page.getByRole("button", { name: "Adopt this plan" }).click();
  await page.waitForURL("**/app/plans/**");
  await checkPage(page);
  const pdf = await bytes(page, () => page.getByRole("link", { name: /PDF/ }).first().click());
  const text = (await readPdf(pdf.data)).text;
  for (const t of ["Alder Mills", "42 inches", "$4,200", "Dana Reed", "I can't see over the counter.", "We will lower it next year.", "Six corners"]) expect(text).toContain(t);
  const book = await bytes(page, () => page.getByRole("link", { name: /Excel/ }).first().click());
  expect(book.name).toMatch(/\.xlsx$/);
  expect(JSON.stringify(readSheet(book.data))).toContain("Village Hall");

  // Later the counter is lowered.
  await page.goto("/app/barriers");
  await page.getByRole("button", { name: "It is fixed" }).click();
  await page.getByLabel("What was done").fill("Measured again: 34 inches");
  await page.getByRole("button", { name: "Mark as fixed" }).click();
  await expect(page.getByText("Measured again: 34 inches")).toBeVisible();
  await page.goto("/app/history");
  await expect(page.getByText("marked a barrier as fixed").first()).toBeVisible();

  // The old link stops working when it is switched off or replaced.
  expect((await visitor.goto(url))!.status()).toBeLessThan(500);
  await other.close();
  expect(errors.filter((e) => !e.includes("ERR_INTERNET_DISCONNECTED"))).toEqual([]);

  // Forget the password, and find the work still there.
  await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await expect(page.getByRole("heading", { name: "Village Hall" })).toBeVisible();
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  const zip = await bytes(page, () => page.getByRole("link", { name: "Download everything" }).click());
  expect(zip.name).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("every kind of stop can be walked to the end on the screen", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  await signUp(page);
  await addPlaces(page, "Annex");
  await page.waitForURL("**/app/places/**");
  for (const kind of Object.keys(kinds) as Kind[]) {
    await page.getByLabel("What is it?").selectOption(kind);
    await page.getByLabel("Your name for it").fill(`My ${kind}`);
    await page.getByRole("button", { name: "Add stop" }).click();
    await expect(page.getByRole("heading", { name: `My ${kind}` })).toBeVisible();
    const given: Answer[] = [];
    // Some questions only come up after a certain answer, so the engine says which is next.
    for (let next = judgeStop(kind, given, "unknown").find((f) => !isDone(f)); next; next = judgeStop(kind, given, "unknown").find((f) => !isDone(f))) {
      const c = next.check, v = fine(c), ask = page.locator(".question");
      await expect(ask.getByText(c.ask, { exact: true }), `${c.id} is asked next`).toBeVisible();
      if (typeof v === "string") await ask.getByRole("button", { name: v === "yes" ? "Yes" : "No", exact: true }).click(); else await measure(page, String(v));
      given.push({ check: c.id, ...(typeof v === "string" ? { answer: v } : { value: v }) });
      await expect(page.locator(".toast"), c.id).toContainText(c.ask);
    }
    await expect(page.getByText("This stop is done. No barriers are left here."), kind).toBeVisible();
    await saved(page);
    await page.getByRole("button", { name: /^All stops at/ }).click();
  }
  expect(errors).toEqual([]);
});

test("a slope can be entered in each way, and a phone reads it", async ({ page }) => {
  await signUp(page);
  await addPlaces(page, "Annex");
  await page.waitForURL("**/app/places/**");
  await page.getByLabel("What is it?").selectOption("ramp");
  await page.getByRole("button", { name: "Add stop" }).click();
  const open = async () => { await page.getByRole("button", { name: new RegExp(`^(Answer|Change): .*(steep|slope)`, "i") }).first().click(); };
  await open();
  for (const [way, a, b, said] of [["percent", "10", "", "1:10 (10%)"], ["degrees", "5.71", "", "1:10 (10%)"], ["ratio", "1:10", "", "1:10 (10%)"], ["rise", "12", "10'", "1:10 (10%)"]] as const) {
    await page.getByLabel("Measured with").selectOption(way);
    await box(page).fill(a);
    if (b) await page.getByLabel("Over what length").fill(b);
    await page.getByRole("button", { name: "Check it" }).click();
    const why = page.getByRole("group").filter({ has: page.getByRole("button", { name: "No", exact: true }) });
    await why.getByRole("button", { name: "No", exact: true }).click();
    await expect(page.locator(".says"), way).toContainText(said);
    await expect(page.locator(".verdict[data-state=barrier]"), way).toBeVisible();
  }
  // A made-up sensor: the phone reads 0.5 degrees high both times, on a slope of 6 degrees.
  await page.getByLabel("Measured with").selectOption("phone");
  const lay = async (beta: number, alpha: number, button: string) => {
    await page.getByRole("button", { name: button }).click();
    await page.evaluate(async ([b, a]) => { for (let i = 0; i < 32; i++) { window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { beta: b + (i % 2 ? 0.02 : -0.02), alpha: a, gamma: 0 })); await new Promise((r) => setTimeout(r, 80)); } }, [beta, alpha]);
  };
  await lay(6.5, 10, "First reading");
  await expect(page.getByText("First reading done")).toBeVisible();
  await lay(-5.5, 190, "Second reading");
  await expect(page.getByText(/10\.5%.*give or take/)).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Use this slope" }).click();
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(page.locator(".verdict[data-state=barrier]")).toBeVisible();
  await saved(page);
});

test("invite a colleague, who can walk but not adopt or delete", async ({ page, browser }) => {
  await signUp(page);
  await addPlaces(page, "Library\nRiverside Park");
  await expect(page.locator(".places li")).toHaveCount(2);
  const guest = newEmail("guest");
  await page.goto("/app/settings");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext({ viewport: page.viewportSize() }), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Alder Mills" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("heading", { name: "Riverside Park" })).toBeVisible();
  await theirs.goto("/app/plan");
  await expect(theirs.getByText("Only an owner of this workspace can adopt it.")).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByText("An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await other.close();
});

test("the sample town fills every screen", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Try the sample town" }).first().click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is sample data")).toBeVisible();
  await expect(page.locator(".places li")).toHaveCount(5);
  await checkPage(page);
  for (const path of ["barriers", "plan", "prices", "history", "settings"]) { await page.goto(`/app/${path}`); await expect(page.getByText(/No comments yet|None yet|No barriers yet/)).toHaveCount(0); await checkPage(page); }
  await page.goto("/app/plan");
  await page.getByRole("link", { name: /^Adopted .* by Dana Whitlock/ }).click();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await checkPage(page);
  await page.goto("/app/settings"); await expect(page.getByText("Pat Okafor")).toBeVisible();
  await page.goto("/app"); await page.getByRole("link", { name: /Library/ }).first().click();
  await expect(page.getByRole("link", { name: /Hallway/ })).toContainText("1 removed");
  await page.goto("/app");
  await page.getByRole("link", { name: /Go on walking/ }).click();
  await page.getByRole("link", { name: /Bins and payment box/ }).click();
  await expect(page.locator(".question")).toBeVisible();
  await checkPage(page);
  await page.goBack(); await expect(page.getByRole("heading", { name: "Stops on the walk" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a link to the draft can be switched off", async ({ page, browser }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Try the sample town" }).first().click(); await page.waitForURL("**/app");
  await page.goto("/app/plan");
  await page.getByRole("button", { name: "Make a link" }).click();
  const url = await page.locator("code").innerText(), other = await browser.newContext(), visitor = await other.newPage();
  await visitor.goto(url); await expect(visitor.getByText("Town of Marlow Falls").first()).toBeVisible();
  const pdf = await bytes(visitor, () => visitor.getByRole("link", { name: "Download as PDF" }).click());
  expect((await readPdf(pdf.data)).text).toContain("Marlow Falls");
  await page.getByRole("button", { name: "Switch off" }).click();
  await expect(page.getByRole("button", { name: "Make a link" })).toBeVisible();
  expect((await visitor.goto(url))!.status()).toBe(404);
  await other.close();
});

test("the live pieces on the home page answer", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/");
  const out = page.locator(".readout");
  await expect(out.getByText("Barrier", { exact: true })).toBeVisible();
  await page.getByLabel("Lift the door end of the ramp").fill("18");
  await expect(out.getByText(/^1:13/)).toBeVisible(); await expect(out.getByText("Nothing goes in the plan.")).toBeVisible();
  const grip = (await page.locator(".grip").boundingBox())!, x = grip.x + grip.width / 2, y = grip.y + grip.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 25, { steps: 4 }); await page.mouse.up();
  await expect(out.getByText("Barrier", { exact: true })).toBeVisible();
  for (const [tab, good, bad] of [["A door", "34", "30"], ["A counter", "34", "40"], ["A mirror", "38", "44"]]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await measure(page, good); await expect(page.locator(".try .verdict")).toHaveAttribute("data-state", "meets");
    await measure(page, bad); await expect(page.locator(".try .verdict")).toHaveAttribute("data-state", "barrier");
  }
  const done = async (v: string) => { await page.getByLabel("What can the town spend each year?").fill(v); return Number(await page.locator(".budget-say b").innerText()); };
  expect(await done("60000")).toBeLessThan(await done("5000"));
  for (const [t, s] of [["Before March 15, 2012", "protected"], ["Nobody knows", "date"], ["On or after that day", "barrier"]]) { await page.getByRole("button", { name: t }).click(); await expect(page.locator(".age .verdict")).toHaveAttribute("data-state", s); }
  await checkPage(page);
  expect(errors).toEqual([]);
});

test("on a phone the links are behind one Menu button", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Help" });
  if (info.project.name !== "phone") { await expect(button).toBeHidden(); await expect(link).toBeVisible(); return; }
  await expect(link).toBeHidden();
  expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
  await button.click(); await checkPage(page);
  await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused();
  await button.click(); await link.click();
  await page.waitForURL("**/help");
});

test("the contact form saves a message", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Message").fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ["/", "/how-it-works", "/method", "/pricing", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await checkPage(page); }
  await signUp(page);
  for (const path of ["/app", "/app/barriers", "/app/plan", "/app/prices", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});
