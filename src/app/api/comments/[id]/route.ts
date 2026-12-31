import { Answer, type CommentRow } from "@/product/walk";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const { answer } = await body(Answer), old = ws.data.get<CommentRow>("comment", params.id, "That comment");
  ws.data.update("comment", old.id, { answer, answered_by: ws.userName, answered_at: new Date().toISOString() });
  ws.record("comment.answered", old.name || "A resident", old.answer, answer);
});
/** For spam. The words stay in the history, so a real comment can't vanish without a trace. */
export const DELETE = api(({ ws, params }) => {
  const c = ws.data.remove<CommentRow>("comment", params.id, "That comment");
  ws.record("comment.deleted", c.name || "A resident", c.body);
}, { owner: true });
