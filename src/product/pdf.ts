import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { money } from "../engine/numbers.ts";
import { type Job, type Kept, type PlanDocument, ruleSources } from "../engine/plan.ts";

const font = (weight: number) => readFileSync(join(process.cwd(), "node_modules/@fontsource/overpass/files", `overpass-latin-${weight}-normal.woff`));
const INK = "#1d2a27", QUIET = "#4c5a56", PINK = "#b80f55", LINE = "#c5cdc9";
const sayDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
/** Signs the font does not have would print as boxes. */
const clean = (s: string) => s.normalize("NFC").replace(/[\u2028\u2029\t]/g, " ").replace(/[^\n\u0020-\u007e\u00a0-\u00ff\u0131\u0152\u0153\u02c6\u02da\u02dc\u2013\u2014\u2018-\u201e\u2020-\u2022\u2026\u20ac\u2122]/gu, "?");

/** The plan as a tagged PDF: headings, lists, tables and pictures carry their meaning for a screen reader. */
export async function planPdf(d: PlanDocument, photo: (id: string) => Buffer | null = () => null): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margins: { top: 64, bottom: 64, left: 64, right: 64 }, pdfVersion: "1.7", tagged: true, lang: "en-US", displayTitle: true, bufferPages: true, info: { Title: `ADA transition plan, ${clean(d.town)}`, Author: clean(d.town), Subject: d.adopted ? `Adopted ${sayDay(d.adopted.on)}` : "Draft for comment", Creator: "Clearwidth" } });
  const parts: Buffer[] = [], end = new Promise<void>((r) => doc.on("end", r));
  doc.on("data", (b: Buffer) => parts.push(b));
  doc.registerFont("text", font(400)); doc.registerFont("bold", font(700));
  const left = 64, width = doc.page.width - 128, floor = () => doc.page.height - 72;
  const root = doc.struct("Document"); doc.addStructure(root);
  const room = (h: number) => { if (doc.y + h > floor()) doc.addPage(); };
  const line = () => { doc.markContent("Artifact", { type: "Layout" }); doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.7).strokeColor(LINE).stroke(); doc.endMarkedContent(); };
  type Parent = PDFKit.PDFStructureElement;

  const heading = (level: 1 | 2 | 3, t: string, mark?: PDFKit.PDFOutline) => {
    const size = [22, 15, 11.5][level - 1];
    room(level === 3 ? 70 : 110);
    if (level === 2) { doc.y += 18; line(); doc.y += 9; } else if (level === 3) doc.y += 9;
    const item = mark?.addItem(clean(t));
    root.add(doc.struct(`H${level}`, {}, () => { doc.font("bold").fontSize(size).fillColor(INK).text(clean(t), left, doc.y, { width, lineGap: 1 }); }));
    doc.y += level === 3 ? 2 : 5;
    return item;
  };
  const para = (t: string, { parent = root, color = INK, size = 10, bold = false, gap = 5, link }: { parent?: Parent; color?: string; size?: number; bold?: boolean; gap?: number; link?: string } = {}) => {
    for (const piece of clean(t).split(/\n+/).filter(Boolean)) {
      doc.font(bold ? "bold" : "text").fontSize(size);
      room(Math.min(doc.heightOfString(piece, { width, lineGap: 2.5 }), 90));
      parent.add(doc.struct(link ? "Link" : "P", {}, () => { doc.font(bold ? "bold" : "text").fontSize(size).fillColor(color).text(piece, left, doc.y, { width, lineGap: 2.5, ...(link ? { link, underline: true } : {}) }); }));
      doc.y += gap;
    }
  };
  const list = (items: string[], color = INK) => {
    if (!items.length) return;
    const l = doc.struct("L"); root.add(l);
    for (const t of items) {
      const li = doc.struct("LI"); l.add(li);
      doc.font("text").fontSize(10); room(Math.min(doc.heightOfString(clean(t), { width: width - 14, lineGap: 2.5 }), 90));
      const y = doc.y;
      li.add(doc.struct("Lbl", {}, () => { doc.fillColor(PINK).text("•", left, y, { width: 10 }); }));
      li.add(doc.struct("LBody", {}, () => { doc.fillColor(color).text(clean(t), left + 14, y, { width: width - 14, lineGap: 2.5 }); }));
      li.end(); doc.y += 3;
    }
    l.end(); doc.y += 3;
  };
  const table = (head: string[], rows: string[][], widths: number[], right: number[] = []) => {
    const t = doc.struct("Table"); root.add(t);
    const put = (cells: string[], header: boolean) => {
      doc.font(header ? "bold" : "text").fontSize(9);
      const at = (i: number) => left + widths.slice(0, i).reduce((a, b) => a + b, 0) * width;
      const h = Math.max(...cells.map((c, i) => doc.heightOfString(clean(c), { width: widths[i] * width - 8, lineGap: 1.5 })));
      if (doc.y + h + 10 > floor()) doc.addPage();
      const y = doc.y, tr = doc.struct("TR"); t.add(tr);
      cells.forEach((c, i) => {
        tr.add(doc.struct(header ? "TH" : "TD", header ? { title: clean(c) } : {}, () => { doc.font(header ? "bold" : "text").fontSize(9).fillColor(INK).text(clean(c) || "-", at(i), y, { width: widths[i] * width - 8, lineGap: 1.5, align: right.includes(i) ? "right" : "left" }); }));
      });
      tr.end(); doc.y = y + h + 4; line(); doc.y += 5; doc.x = left;
    };
    const tall = (rows.length + 1) * 26;
    if (tall < 420) room(tall); // A short table stays on one page, with its headings.
    put(head, true); for (const r of rows) put(r, false);
    t.end(); doc.y += 6;
  };

  const s = d.settings, t = d.totals, out = doc.outline;
  heading(1, "ADA transition plan", out);
  para(d.town, { size: 14, bold: true, gap: 3 });
  para(d.adopted ? `Adopted ${sayDay(d.adopted.on)} by ${d.adopted.by}.` : `Draft of ${sayDay(d.made)}. Not adopted yet.`, { color: d.adopted ? INK : PINK, bold: true });
  para(`This plan lists the physical barriers that limit access to ${d.town}'s programs for people with disabilities, how each one will be removed, when, and who is responsible. Federal rules ask public bodies with 50 or more employees for it (28 CFR 35.150(d)).`);
  const cost = `${money(t.cost)}${t.unpriced ? `, plus ${t.unpriced} ${t.unpriced === 1 ? "job" : "jobs"} still without a price` : ""}`;
  table(["In short", "This plan"], [
    ["Places surveyed", String(d.places.length)], ["Barriers to remove", String(t.barriers)], ["Barriers already removed", String(t.done)], ["Planning cost", cost],
    ["Years", d.years.length ? (d.years.length === 1 ? String(d.years[0].year) : `${d.years[0].year} to ${d.years.at(-1)!.year}`) : "None needed"], ["Yearly budget", money(s.budget)],
    ["Responsible official", s.official_name ? `${s.official_name}${s.official_title ? `, ${s.official_title}` : ""}` : "Not named yet"],
  ], [0.36, 0.64]);

  heading(2, "Who is responsible", out);
  para(s.official_name ? `${s.official_name}, ${s.official_title}, is responsible for carrying out this plan.${s.official_contact ? ` Contact: ${s.official_contact}` : ""}` : "No official is named yet.");
  if (s.inspect_at) para(`Where to read this plan: ${s.inspect_at}`);
  if (s.alternate) para(`Other formats: ${s.alternate}`);

  heading(2, "How the survey was done", out);
  para(`Town staff walked each place with the questions in Clearwidth and a tape measure. ${t.answered} of ${t.asked} questions were answered. Each measurement was compared with the 2010 ADA Standards for Accessible Design. Things that were not altered on or after March 15, 2012 and that meet the 1991 Standards are listed apart, because the rule lets them stay (28 CFR 35.150(b)(2)).`);
  para("The survey does not cover elevators beyond the basics, pools, showers, exercise machines, boat launches, golf, holding cells, housing, traffic signals or street crossings, or state building codes, which can be stricter.");
  table(["Place", "Kind", "Used", "Answered", "Barriers", "Planning cost"], d.places.map((p) => [p.address ? `${p.name}, ${p.address}` : p.name, p.kind, p.used, `${p.answered} of ${p.asked}`, String(p.barriers), `${money(p.cost)}${p.unpriced ? ` + ${p.unpriced} unpriced` : ""}`]), [0.3, 0.18, 0.15, 0.13, 0.1, 0.14], [4, 5]);

  heading(2, "Schedule and yearly steps", out);
  const jobs = new Map(d.jobs.map((j) => [j.key, j]));
  if (!d.jobs.length) para("There is no work to schedule.");
  else {
    para(`The most used places and the barriers that stop people come first. Work of $500 or less goes in the first year. Money that is not spent in a year is kept for the next.`);
    table(["Year", "Jobs", "Cost", "Left at year end"], d.years.map((y) => [String(y.year), String(y.jobs.length), money(y.cost), y.over ? `${money(-y.left)} over` : money(y.left)]), [0.25, 0.25, 0.25, 0.25], [1, 2, 3]);
    for (const y of d.years) {
      heading(3, `Steps in ${y.year}`);
      list(y.jobs.length ? y.jobs.map((k) => { const j = jobs.get(k)!; return `${j.place}, ${j.stop}: ${j.fix.toLowerCase()}. ${j.cost == null ? "Needs a quote." : money(j.cost)}`; }) : ["Save this year's money for the larger work that follows."]);
    }
    if (d.never.length) para(`${d.never.length} ${d.never.length === 1 ? "job does" : "jobs do"} not fit the yearly budget and ${d.never.length === 1 ? "has" : "have"} no year yet.`, { color: PINK });
  }

  const detail = out.addItem("Barriers and how they will be removed");
  heading(2, "Barriers and how they will be removed");
  if (!d.jobs.length) para("No barriers are open.");
  const block = (j: Job) => {
    const pictures = [...new Set(j.problems.map((p) => p.photo).filter((x) => x !== null))].map(photo).filter((x) => x !== null).slice(0, 3);
    if (pictures.length) room(270); // Keep a job and its pictures on one page.
    heading(3, `${j.stop}: ${j.fix.toLowerCase()}`);
    list(j.problems.map((p) => `${p.say} (${p.ref})${p.note ? ` Note: ${p.note}` : ""}`));
    para(`${j.method} ${j.why}`);
    para(j.doneOn ? `Done ${sayDay(j.doneOn)}.${j.doneNote ? ` ${j.doneNote}` : ""}` : `${j.year ? `Year: ${j.year}. ` : ""}${j.cost == null ? "Cost: needs a quote." : `Cost: ${money(j.cost)}, ${j.quantity} ${j.units} at ${money(j.price!)}${j.sizeGuessed ? ", usual size, not measured" : ""}. Price: ${/^(Your|From) /.test(j.priceNote) ? (j.priceNote.startsWith("Your") ? "the town's own, for this job" : "the town's own price list") : j.priceNote}.`}`, { color: QUIET });
    if (pictures.length) {
      room(128); const y = doc.y;
      pictures.forEach((b, i) => { try { root.add(doc.struct("Figure", { alt: `Photo of ${clean(j.stop)} at ${clean(j.place)}` }, () => { doc.image(b, left + i * 162, y, { fit: [152, 114] }); })); } catch { /* A picture that can't be drawn is left out. */ } });
      doc.y = y + 122; doc.x = left;
    }
  };
  for (const p of d.places) {
    const here = d.jobs.filter((j) => j.place === p.name);
    if (!here.length) continue;
    room(120); doc.y += 8; detail.addItem(clean(p.name));
    root.add(doc.struct("H3", {}, () => { doc.font("bold").fontSize(13).fillColor(PINK).text(clean(p.name), left, doc.y, { width }); }));
    here.forEach(block);
  }
  const keptList = (title: string, say: string, rows: Kept[], more = false) => {
    if (!rows.length) return;
    heading(2, title, out); para(say);
    list(rows.map((k) => `${k.place}, ${k.stop}: ${k.say} (${k.ref})${more && k.note ? ` ${k.note}` : ""}`));
  };
  if (d.done.length) { heading(2, "Barriers already removed", out); d.done.forEach((j) => { heading(3, `${j.place}, ${j.stop}: ${j.fix.toLowerCase()}`); para(`Done ${sayDay(j.doneOn!)}.${j.doneNote ? ` ${j.doneNote}` : ""} It was: ${j.problems.map((p) => p.say).join(" ")}`); }); }
  keptList("Handled another way", "The rule lets a town give access to a program by other means than building, such as moving it to a place people can reach (28 CFR 35.150(b)(1)).", d.other, true);
  keptList("Protected by the 1991 Standards", "These don't meet the 2010 Standards. They meet the 1991 Standards and were not altered on or after March 15, 2012, so they may stay. If they are ever altered, the newer rule applies.", d.protected);
  keptList("Date still needed", "These meet the 1991 Standards. Whether they may stay depends on when they were last altered.", d.dates);
  keptList("To be measured again", "The slope is too close to the limit for the tool that was used.", d.close);
  if (s.streets === "yes") { heading(2, "Curb ramps along streets", out); para(s.streets_note || "Not written yet."); }
  heading(2, "How the public took part", out);
  para(s.public_note || "Not written yet.");
  for (const c of d.comments) {
    heading(3, `${c.name || "A resident"}, ${sayDay(c.created_at)}${c.place ? `, about ${c.place}` : ""}`);
    para(c.body); para(c.answer ? `Answer: ${c.answer}` : "Not answered yet.", { color: QUIET });
  }
  if (s.notice) { heading(2, "Public notice", out); para(s.notice); }
  if (s.coordinator || s.grievance) { heading(2, "ADA coordinator and complaints", out); if (s.coordinator) para(`ADA coordinator: ${s.coordinator}`); if (s.grievance) para(s.grievance); }
  if (!d.adopted) { const open = d.needs.filter((n) => !n.ok); if (open.length) { heading(2, "What this draft still needs", out); list(open.map((n) => `${n.say} (${n.ref})`)); } }
  heading(2, "Sources", out);
  for (const x of Object.values(ruleSources)) para(x.name, { link: x.url });
  para("28 CFR Part 35, Nondiscrimination on the Basis of Disability in State and Local Government Services", { link: "https://www.ada.gov/law-and-regs/regulations/title-ii-2010-regulations/" });
  if (d.priceSources.length) { para("Planning prices come from these public plans where the town did not enter its own. They are not bids."); for (const p of d.priceSources) para(`${p.name}, ${p.year}: ${p.what}`, { link: p.url }); }
  para("This plan is a working document. It is not legal advice.", { color: QUIET });
  root.end();

  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i); const m = doc.page.margins.bottom; doc.page.margins.bottom = 0;
    doc.markContent("Artifact", { type: "Pagination" });
    doc.font("text").fontSize(8.5).fillColor(QUIET).text(clean(`${d.town}, ADA transition plan${d.adopted ? "" : ", draft"}`), left, doc.page.height - 44, { width: width / 2, lineBreak: false }).text(`${i + 1} of ${count}`, left + width / 2, doc.page.height - 44, { width: width / 2, align: "right", lineBreak: false });
    doc.endMarkedContent(); doc.page.margins.bottom = m;
  }
  doc.end(); await end;
  return Buffer.concat(parts);
}
