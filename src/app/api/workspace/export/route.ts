import { product } from "@config";
import { api, download } from "@/server/api";
import { today } from "@/server/zone";
import { exportWorkspace } from "@/server/export";

export const GET = api(({ ws }) => {
  ws.record("workspace.exported");
  return download(exportWorkspace(ws.id), `${product.slug}-export-${today(ws)}.zip`, "application/zip");
}, { owner: true, always: true });
