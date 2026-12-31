import type { Metadata } from "next";
import { PriceForm } from "@/client/job";
import { fixes, priceSources } from "@/engine/fixes";
import { money } from "@/engine/numbers";
import { documentOf } from "@/product/walk";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
export const metadata: Metadata = { title: "Prices" };

export default async function Page() {
  const ws = await pageWorkspace(), used = new Set(documentOf(ws.data, ws.name).jobs.map((j) => j.fixId)), can = standing(ws.id).canWrite;
  const mine = new Map(ws.data.list<{ fix_id: string; price: number; source: string }>("price").map((p) => [p.fix_id, p]));
  const list = (all: typeof fixes) => <ul className="price-list">{all.map((f) => { const own = mine.get(f.id), from = f.from && priceSources[f.from]; return (
    <li key={f.id}><div><h3>{f.name}</h3><p>{f.method}</p><p className="quiet-text">{f.price == null ? "No public price found. Ask for a quote." : <>Planning price {money(f.price)} {f.unit === "each" ? "each" : `for each ${f.unit}`}, from <a href={from!.url}>{from!.name}, {from!.year}</a></>}</p></div>
      {can ? <PriceForm fix={f.id} name={f.name} unit={f.unit === "each" ? "each" : `per ${f.unit}`} usual={f.price} price={own?.price ?? null} source={own?.source ?? ""} /> : <p>{own ? `Your price: ${money(own.price)}. ${own.source}` : "No price of your own."}</p>}</li>); })}</ul>;
  const now = fixes.filter((f) => used.has(f.id)), rest = fixes.filter((f) => !used.has(f.id));
  return (
    <>
      <h1>Prices</h1>
      <p className="lead">Planning prices come from other towns&apos; public plans, some of them old. Your own quotes are better. A price you enter here is used for every job with that fix.</p>
      {now.length > 0 && <section><h2>In your plan now</h2>{list(now)}</section>}
      {rest.length > 0 && (now.length ? <details className="about"><summary>Every other fix ({rest.length})</summary>{list(rest)}</details> : list(rest))}
    </>
  );
}
