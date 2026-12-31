import { fixById } from "@/engine/fixes";
import { PriceChange } from "@/product/walk";
import { api } from "@/server/api";

type Row = { id: string; fix_id: string; price: number; source: string };
export const GET = api(({ ws }) => ({ prices: ws.data.list<Row>("price").map(({ fix_id, price, source }) => ({ fix: fix_id, price, source })) }));
export const PUT = api(async ({ ws, body }) => {
  const { fix, price, source } = await body(PriceChange), old = ws.data.list<Row>("price", { where: { fix_id: fix } })[0];
  if (price === null) { if (old) ws.data.remove("price", old.id); } else if (old) ws.data.update("price", old.id, { price, source }); else ws.data.insert("price", { fix_id: fix, price, source });
  if (old?.price !== price) ws.record("price.changed", fixById.get(fix)!.name, old?.price ?? "planning price", price ?? "planning price");
});
