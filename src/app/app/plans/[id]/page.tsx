import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareLink } from "@/client/account-forms";
import { documentOf, type PlanRow } from "@/product/walk";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { PlanView } from "@/ui/plan-view";
export const metadata: Metadata = { title: "Read the plan" };
export default async function Page({ params }: PageProps<"/app/plans/[id]">) {
  const { id } = await params, ws = await pageWorkspace(), row = ws.data.find<PlanRow>("plan", id);
  if (!row) notFound();
  return (
    <>
      <p className="row"><Link href="/app/plan">Back to the draft</Link><a className="button" href={`/api/plans/${id}/pdf`} download>Download PDF</a><a className="button light" href={`/api/plans/${id}/sheet`} download>Work list (Excel)</a></p>
      {row.adopted_at && <section><h2>Link for the public</h2><ShareLink kind="plan" id={id} link={getShare(ws, "plan", id)} /></section>}
      <PlanView d={documentOf(ws.data, ws.name, row)} />
    </>
  );
}
