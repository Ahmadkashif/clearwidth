import { planPdf } from "@/product/pdf";
import { documentOf, NewComment, type PlanRow, safeName } from "@/product/walk";
import { download, visitor } from "@/server/api";
import { today } from "@/server/zone";
import { Oops } from "@/server/errors";
import { scoped } from "@/server/scoped";

/** A comment from someone who has the link to the draft. */
export const POST = visitor<PlanRow>("plan", async ({ visit, body }) => {
  const { website, ...c } = await body(NewComment);
  if (website) return; // Only a program fills a field that people can't see.
  if (visit.row.adopted_at) throw new Oops(409, "This plan is adopted, so comments are closed. Contact the official named in it.");
  if (visit.row.comments_until && today({ id: visit.workspaceId }) > visit.row.comments_until) throw new Oops(409, `Comments closed on ${visit.row.comments_until}. You can still contact the official named in the plan.`);
  const data = scoped(visit.workspaceId);
  if (data.count("comment") >= 5000) throw new Oops(409, "No more comments fit here. Contact the official named in the plan.");
  data.insert("comment", { ...c, plan_id: visit.row.id });
  visit.record(c.name || "A resident", "comment.added", c.place || null, undefined, c.body);
});
/** The plan as a PDF, without photos: they may show people who did not agree to be on a public page. */
export const GET = visitor<PlanRow>("plan", async ({ visit }) => {
  const d = documentOf(scoped(visit.workspaceId), visit.workspaceName, visit.row);
  return download(new Uint8Array(await planPdf(d)), `${safeName(d.town)} ADA transition plan.pdf`, "application/pdf");
});
