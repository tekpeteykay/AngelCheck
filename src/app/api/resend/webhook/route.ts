import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendInboxAlert } from "@/lib/email";

/*
 * Resend webhook: emails the team when a customer writes to the Resend inbox.
 * In Resend (Webhooks) send only inbox.email.received to https://<your domain>/api/resend/webhook
 * and put its signing secret in RESEND_WEBHOOK_SECRET.
 */

type InboxEvent = {
  type: string;
  data?: {
    inbox_id: string;
    thread_id: string;
    email_id: string;
    thread?: { folder?: string };
    email?: { from: string; to?: string[]; reply_to?: string[]; subject?: string | null; attachments?: { filename?: string | null }[] };
  };
};

/** Resend signs with Svix: HMAC-SHA256 over "id.timestamp.body". */
function verified(req: Request, raw: string, secret: string) {
  const id = req.headers.get("svix-id");
  const ts = req.headers.get("svix-timestamp");
  const signatures = req.headers.get("svix-signature");
  if (!id || !ts || !signatures) return false;
  if (!(Math.abs(Date.now() / 1000 - Number(ts)) < 300)) return false; // old requests can't be replayed
  const expected = createHmac("sha256", Buffer.from(secret.replace(/^whsec_/, ""), "base64")).update(`${id}.${ts}.${raw}`).digest();
  return signatures.split(" ").some((s) => {
    const [version, value] = s.split(",");
    const given = Buffer.from(value || "", "base64");
    return version === "v1" && given.length === expected.length && timingSafeEqual(given, expected);
  });
}

function htmlToText(html: string) {
  return html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\n\s*\n\s*/g, "\n\n")
    .trim();
}

/** The event has no message text. Reading it needs a full-access API key; without one the alert goes out without it. */
async function messageText(d: NonNullable<InboxEvent["data"]>) {
  try {
    const path = [d.inbox_id, "threads", d.thread_id, "emails", d.email_id].map(encodeURIComponent).join("/");
    const res = await fetch(`https://api.resend.com/inboxes/${path}`, {
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.warn("[inbox] could not read the message text", res.status);
      return null;
    }
    const m = (await res.json()) as { text?: string | null; html?: string | null };
    return m.text?.trim() || (m.html ? htmlToText(m.html) : "") || null;
  } catch (e) {
    console.warn("[inbox] could not read the message text", e);
    return null;
  }
}

export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "Resend webhook not configured" }, { status: 501 });

  const raw = await req.text();
  if (!verified(req, raw, secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });

  const event = JSON.parse(raw) as InboxEvent;
  const d = event.data;
  // The email is absent when it was deleted before the event was sent.
  if (event.type !== "inbox.email.received" || !d?.email || ["spam", "trash"].includes(d.thread?.folder ?? "")) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const e = d.email;
  const ok = await sendInboxAlert({
    id: d.email_id,
    from: e.from,
    to: e.to ?? [],
    replyTo: e.reply_to?.[0],
    subject: e.subject ?? "",
    body: await messageText(d),
    attachments: (e.attachments ?? []).map((a) => a.filename || "unnamed file"),
  });
  // An error makes Resend send the event again later; the email id stops a repeat alert.
  return ok ? NextResponse.json({ received: true }) : NextResponse.json({ error: "Alert not sent" }, { status: 500 });
}
