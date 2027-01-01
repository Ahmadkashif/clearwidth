import type { Metadata } from "next";
import Link from "next/link";
import { CommentForm } from "@/client/plan-forms";
import { documentOf, type PlanRow } from "@/product/walk";
import { pageShare } from "@/server/page";
import { today } from "@/server/zone";
import { scoped } from "@/server/scoped";
import { Logo } from "@/ui/logo";
import { sayDay } from "@/ui/mark";
import { PlanView } from "@/ui/plan-view";
export const metadata: Metadata = { title: "ADA transition plan", robots: "noindex" };

export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row, workspaceId, workspaceName } = await pageShare<PlanRow>("plan", token);
  const d = documentOf(scoped(workspaceId), workspaceName, row), closed = !!row.adopted_at || (!!row.comments_until && today({ id: workspaceId }) > row.comments_until);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <main id="main" className="work public">
        <p className="row"><a className="button light" href={`/api/shared/${token}`} download>Download as PDF</a>{!closed && <a href="#comment">Comment on this draft</a>}</p>
        <PlanView d={d} />
        <section id="comment"><h2>Comment</h2>{closed ? <p>{row.adopted_at ? "This plan is adopted, so comments are closed. To raise something, contact the official named above." : `Comments closed on ${sayDay(row.comments_until!)}. You can still contact the official named above.`}</p> : <>{row.comments_until && <p>The town takes comments until {sayDay(row.comments_until)}.</p>}<CommentForm token={token} places={d.places.map((p) => p.name)} /></>}</section>
        <footer className="made"><Link href="/" aria-label="Clearwidth home"><Logo /></Link><p>{workspaceName} made this plan with Clearwidth.</p></footer>
      </main>
    </>
  );
}
