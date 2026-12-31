import { strFromU8, unzipSync } from "fflate";

/** The words of a PDF as a reader sees them, and what a screen reader is told. */
export async function readPdf(bytes: Uint8Array) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0 }), pdf = await task.promise;
  const pages: string[] = [], roles: Record<string, number> = {}, alts: string[] = [], colliding: string[] = [];
  type Node = { role?: string; alt?: string; children?: Node[] };
  const visit = (n: Node | null) => { if (!n) return; if (n.role) roles[n.role] = (roles[n.role] ?? 0) + 1; if (n.alt) alts.push(n.alt); n.children?.forEach(visit); };
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i), { items } = await page.getTextContent(), lines = items.filter((x) => "str" in x && x.str.trim() !== "") as { str: string; transform: number[]; width: number; height: number }[];
    pages.push(lines.map((x) => x.str).join(" ").replace(/\s+/g, " "));
    visit((await page.getStructTree()) as Node);
    for (const a of lines) { const [x, y] = [a.transform[4], a.transform[5]]; if (x < 60 || x + a.width > 552 || y < 30 || y > 740) colliding.push(`page ${i} outside: ${a.str}`); for (const b of lines) if (a !== b && Math.abs(y - b.transform[5]) < 5 && x < b.transform[4] + b.width - 1 && b.transform[4] < x + a.width - 1) colliding.push(`page ${i}: ${a.str} / ${b.str}`); }
  }
  const meta = await pdf.getMetadata(), out = { text: pages.join(" "), pages, roles, alts, colliding, outline: (await pdf.getOutline())?.map((o) => o.title) ?? [], title: (meta.info as { Title: string }).Title, lang: (meta.info as { Language?: string }).Language, marked: await pdf.getMarkInfo().then((m: unknown) => (m instanceof Map ? m.get("Marked") : (m as { Marked?: boolean } | null)?.Marked)) };
  await task.destroy(); return out;
}

export function readSheet(bytes: Uint8Array) {
  const files = unzipSync(bytes), text = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const names = [...strFromU8(files["xl/workbook.xml"]).matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
  return Object.fromEntries(names.map((n, i) => [n, [...strFromU8(files[`xl/worksheets/sheet${i + 1}.xml`]).matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map((r) => [...r[1].matchAll(/<c [^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => (c[1]?.includes("<t") ? text(/<t[^>]*>([\s\S]*)<\/t>/.exec(c[1])![1]) : c[1] ? Number(/<v>(.*)<\/v>/.exec(c[1])![1]) : "")))]));
}
