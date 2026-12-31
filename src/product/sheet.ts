import { strToU8, zipSync } from "fflate";
import type { PlanDocument } from "../engine/plan.ts";

type Cell = string | number | null | { f: string; v: number };
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const col = (i: number) => String.fromCharCode(65 + i);
type Sheet = { name: string; widths: number[]; money: number[]; rows: Cell[][] };

function xml({ widths, money, rows }: Sheet) {
  const cell = (c: Cell, r: number, i: number) => {
    const ref = `${col(i)}${r + 1}`, s = r === 0 ? 1 : money.includes(i) ? 2 : 3;
    if (c === null || c === "") return `<c r="${ref}" s="${s}"/>`;
    if (typeof c === "number") return `<c r="${ref}" s="${s}"><v>${c}</v></c>`;
    if (typeof c === "object") return `<c r="${ref}" s="${s}"><f>${c.f}</f><v>${c.v}</v></c>`;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  };
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows.map((r, n) => `<row r="${n + 1}">${r.map((c, i) => cell(c, n, i)).join("")}</row>`).join("")}</sheetData></worksheet>`;
}

/** The capital list as an Excel file. Costs are formulas, so changing a price or a size changes the total. */
export function planSheet(d: PlanDocument): Uint8Array {
  const n = d.jobs.length, jobs: Sheet = {
    name: "Work", widths: [8, 24, 24, 26, 52, 12, 10, 18, 12, 14, 26, 36], money: [8, 9],
    rows: [["Year", "Place", "Stop", "Work", "Barriers", "Section", "Size", "Unit", "Unit price", "Cost", "Price from", "Why this order"],
      ...d.jobs.map((j, i): Cell[] => [j.year, j.place, j.stop, j.fix, j.problems.map((p) => p.say).join(" "), [...new Set(j.problems.map((p) => p.ref))].join(", "), j.quantity, j.units, j.price, j.price == null ? null : { f: `G${i + 2}*I${i + 2}`, v: Math.round(j.quantity * j.price * 100) / 100 }, j.sizeGuessed ? `${j.priceNote}. Usual size, not measured` : j.priceNote, j.why]),
      ["", "Total", "", "", d.totals.unpriced ? `${d.totals.unpriced} without a price` : "", "", null, "", null, n ? { f: `SUM(J2:J${n + 1})`, v: d.jobs.reduce((s, j) => s + (j.price == null ? 0 : j.quantity * j.price), 0) } : 0, "", ""]],
  };
  const years: Sheet = { name: "Years", widths: [10, 10, 14, 18], money: [2, 3], rows: [["Year", "Jobs", "Cost", "Left at year end"], ...d.years.map((y): Cell[] => [y.year, y.jobs.length, n ? { f: `SUMIF(Work!A2:A${n + 1},A${d.years.indexOf(y) + 2},Work!J2:J${n + 1})`, v: y.cost } : 0, Math.round(y.left)])] };
  const rest: Sheet = {
    name: "Not in the bill", widths: [26, 26, 26, 60, 40, 60], money: [],
    rows: [["Why", "Place", "Stop", "What was found", "Sections", "Note"],
      ...([["Already done", d.done.flatMap((j) => j.problems.map((p) => ({ place: j.place, stop: j.stop, say: p.say, ref: p.ref, note: `Done ${j.doneOn}. ${j.doneNote}`.trim() })))], ["Handled another way", d.other], ["Protected by the 1991 Standards", d.protected], ["Date still needed", d.dates], ["Measure again", d.close]] as const).flatMap(([why, rows]) => rows.map((k): Cell[] => [why, k.place, k.stop, k.say, k.ref, k.note]))],
  };
  const sheets = [jobs, years, rest], files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
    "_rels/.rels": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs></styleSheet>'),
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(xml(s)); });
  return zipSync(files, { level: 6 });
}
