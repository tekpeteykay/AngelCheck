import { getAdminSession } from "@/lib/admin-auth";
import { deleteFeedback, getFeedback, getFeedbackLink, insertFeedback, listFeedback, logActivity, updateFeedback, type FeedbackNote } from "@/lib/db";
import { clientIp, rateLimited } from "@/lib/spam";

/**
 * Client feedback markers. A reviewer opens the site with a share link (?review=<token>) and pins
 * notes on any page. Signed-in admins can see every note, reply, mark notes done and delete them.
 */

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const cleanPage = (v: unknown) => {
  const p = str(v, 300).split(/[?#]/)[0];
  return p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/admin") ? p : null;
};

/** Who is asking: an admin, a reviewer with an active link, or nobody. */
async function who(token: unknown) {
  const admin = await getAdminSession();
  if (admin) return { admin: true as const, name: admin.name || "AngelCheck team", token: null as string | null };
  const link = typeof token === "string" ? await getFeedbackLink(token) : null;
  if (link?.active) return { admin: false as const, name: link.label, token: link.token };
  return null;
}

function publicNote(n: FeedbackNote, admin: boolean) {
  return admin ? n : { ...n, link_token: undefined };
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const me = await who(u.searchParams.get("token"));
  if (!me) return json({ error: "This feedback link has expired or was switched off." }, 403);
  const page = cleanPage(u.searchParams.get("page"));
  const notes = page ? await listFeedback({ page }) : [];
  return json({ admin: me.admin, reviewer: me.name, notes: notes.map((n) => publicNote(n, me.admin)) });
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const me = await who(body.token);
  if (!me) return json({ error: "This feedback link has expired or was switched off." }, 403);
  if (!me.admin && (await rateLimited(clientIp(req), 60, 10 * 60 * 1000, "feedback"))) return json({ error: "That’s a lot of notes in a short time. Please wait a few minutes." }, 429);
  const page = cleanPage(body.page);
  const comment = str(body.comment, 4000);
  if (!page || !comment) return json({ error: "Please write a note first." }, 400);
  const note = await insertFeedback({
    page,
    page_title: str(body.page_title, 200) || null,
    selector: str(body.selector, 1000) || null,
    rel_x: num(body.rel_x),
    rel_y: num(body.rel_y),
    page_x: num(body.page_x),
    page_y: num(body.page_y),
    viewport_w: num(body.viewport_w),
    element_text: str(body.element_text, 160) || null,
    comment,
    author: str(body.author, 80) || me.name,
    link_token: me.token,
  });
  return json({ note: publicNote(note, me.admin) });
}

export async function PATCH(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const me = await who(body.token);
  if (!me) return json({ error: "This feedback link has expired or was switched off." }, 403);
  const note = await getFeedback(str(body.id, 60));
  if (!note) return json({ error: "That note no longer exists." }, 404);
  const action = str(body.action, 20);

  if (action === "reply") {
    const text = str(body.text, 4000);
    if (!text) return json({ error: "Write a reply first." }, 400);
    if (!me.admin && (await rateLimited(clientIp(req), 60, 10 * 60 * 1000, "feedback"))) return json({ error: "Please wait a few minutes." }, 429);
    const replies = [...(note.replies ?? []), { author: me.admin ? me.name : str(body.author, 80) || me.name, text, at: new Date().toISOString(), admin: me.admin }];
    await updateFeedback(note.id, { replies });
    return json({ note: publicNote({ ...note, replies }, me.admin) });
  }

  // Marking done, reopening and deleting are for the AngelCheck team only.
  if (!me.admin) return json({ error: "Only the AngelCheck team can do that." }, 403);
  if (action === "done" || action === "reopen") {
    const patch = action === "done" ? { status: "done" as const, resolved_at: new Date().toISOString(), resolved_by: me.name } : { status: "open" as const, resolved_at: null, resolved_by: null };
    await updateFeedback(note.id, patch);
    await logActivity(me.name, action === "done" ? "Marked feedback done" : "Reopened feedback", `#${note.number}`);
    return json({ note: { ...note, ...patch } });
  }
  if (action === "delete") {
    await deleteFeedback(note.id);
    await logActivity(me.name, "Deleted feedback", `#${note.number}`);
    return json({ deleted: true });
  }
  return json({ error: "Unknown action" }, 400);
}
