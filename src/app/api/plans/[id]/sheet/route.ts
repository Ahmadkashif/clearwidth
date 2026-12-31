import { planSheet } from "@/product/sheet";
import { documentOf, type PlanRow, safeName } from "@/product/walk";
import { api, download } from "@/server/api";

export const GET = api(({ ws, params }) => {
  const d = documentOf(ws.data, ws.name, ws.data.get<PlanRow>("plan", params.id, "That plan"));
  return download(new Uint8Array(planSheet(d)), `${safeName(d.town)} barrier work list${d.adopted ? ` ${d.adopted.on}` : ""}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}, { always: true });
