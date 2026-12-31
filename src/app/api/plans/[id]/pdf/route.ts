import { planPdf } from "@/product/pdf";
import { documentOf, type PlanRow, safeName } from "@/product/walk";
import { api, download } from "@/server/api";
import { readFile } from "@/server/files";

export const GET = api(async ({ ws, req, params }) => {
  const d = documentOf(ws.data, ws.name, ws.data.get<PlanRow>("plan", params.id, "That plan")), photos = !new URL(req.url).searchParams.has("plain");
  const bytes = await planPdf(d, photos ? (id) => { try { return readFile(ws.id, id).data; } catch { return null; } } : undefined);
  return download(new Uint8Array(bytes), `${safeName(d.town)} ADA transition plan${d.adopted ? ` ${d.adopted.on}` : " draft"}.pdf`, "application/pdf");
}, { always: true });
