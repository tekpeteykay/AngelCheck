import { createHmac, timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { replyToEmail } from "@/lib/automations";
import { sendInboxAlert, type Incoming, type MailFile } from "@/lib/email";

/*
 * Resend webhook: emails the team when a customer writes to the Resend inbox.
 * In Resend (Webhooks) send only inbox.email.received to https://<your domain>/api/resend/webhook
 * and put its signing secret in RESEND_WEBHOOK_SECRET.
 * The customer then gets an automatic reply, unless it is switched off in Admin > Automations.
 */

type InboxEvent = {
  type: string;
  data?: {
    inbox_id: string;
    thread_id: string;
    email_id: string;
    thread?: { folder?: string };
    email?: { from: string; to?: string[]; reply_to?: string[]; subject?: string | null; message_id?: string | null; attachments?: { filename?: string | null }[] };
  };
};

// Reading the message and downloading its files takes longer than a normal request.
export const maxDuration = 60;

// Most mail services refuse emails over 25 MB, and files grow by a third when emailed.
const MAX_FILES_BYTES = 17 * 1024 * 1024;

// Types that Resend won't send or Gmail won't accept. One of these would stop the whole alert arriving.
const BLOCKED = new Set(
  ("ade adp apk app appx asp bas bat cab cer chm cmd com cpl crt csh der diagcab dll dmg exe fxp gadget hlp hta img inf ins iso isp its jar js jse ksh lib lnk " +
    "mad maf mag mam maq mar mas mat mau mav maw mda mdb mde mdt mdw mdz msc msh msh1 msh2 mshxml msh1xml msh2xml msi msix msp mst nsh ops pcd pif plg prf prg " +
    "ps1 ps1xml ps2 ps2xml psc1 psc2 reg scf scr sct shb shs sys tmp url vb vbe vbs vhd vps vsmacros vss vst vsw vxd ws wsc wsf wsh xll xnk").split(" "),
);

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
    return m.text?.trim() || (m.html ? htmlToText(m.html) : "");
  } catch (e) {
    console.warn("[inbox] could not read the message text", e);
    return null;
  }
}

/** The hidden lines at the top of an email, which say if a machine sent it, and whether the sender's address is real. */
async function envelope(emailId: string): Promise<Pick<Incoming, "headers" | "forged">> {
  try {
    const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const m = (await res.json()) as { headers?: Record<string, unknown> | null; authentication?: { dmarc?: string | null } | null };
    const headers = m.headers ? Object.fromEntries(Object.entries(m.headers).map(([k, v]) => [k.toLowerCase(), String(v)])) : null;
    return { headers, forged: m.authentication?.dmarc === "fail" };
  } catch (e) {
    console.warn("[inbox] could not read the email's headers", e);
    return { headers: null, forged: false };
  }
}

type Listed = { id: string; filename?: string | null; size?: number | null; download_url: string };

/** Downloads the customer's files. Any that are too big, blocked or unavailable come back by name only. */
async function getFiles(emailId: string, names: string[]): Promise<{ files: MailFile[]; notAttached: string[] }> {
  if (!names.length) return { files: [], notAttached: [] };
  try {
    const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`, {
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.warn("[inbox] could not list the attachments", res.status);
      return { files: [], notAttached: names };
    }
    const { data } = (await res.json()) as { data: Listed[] };
    let room = MAX_FILES_BYTES;
    const results = await Promise.all(
      data.map(async (a) => {
        const filename = a.filename || "unnamed file";
        const size = a.size ?? Infinity;
        if (BLOCKED.has(filename.split(".").pop()!.trim().toLowerCase()) || size > room) return { filename };
        room -= size;
        try {
          const file = await fetch(a.download_url, { signal: AbortSignal.timeout(10000) });
          if (!file.ok) throw new Error(`HTTP ${file.status}`);
          return { filename, content: Buffer.from(await file.arrayBuffer()).toString("base64") };
        } catch (e) {
          console.warn("[inbox] could not download an attachment", e);
          return { filename };
        }
      }),
    );
    return {
      files: results.flatMap((r) => (r.content ? [{ filename: r.filename, content: r.content }] : [])),
      notAttached: results.filter((r) => !r.content).map((r) => r.filename),
    };
  } catch (e) {
    console.warn("[inbox] could not list the attachments", e);
    return { files: [], notAttached: names };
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
  const [body, attachments] = await Promise.all([messageText(d), getFiles(d.email_id, (e.attachments ?? []).map((a) => a.filename || "unnamed file"))]);
  const mail = { id: d.email_id, from: e.from, to: e.to ?? [], replyTo: e.reply_to?.[0], subject: e.subject ?? "", body, messageId: e.message_id };
  const ok = await sendInboxAlert({ ...mail, ...attachments });
  // Only once the team has it, so nobody is told their email arrived when it didn't.
  if (ok) after(async () => replyToEmail({ ...mail, ...(await envelope(mail.id)) }));
  // An error makes Resend send the event again later; the email id stops a repeat alert.
  return ok ? NextResponse.json({ received: true }) : NextResponse.json({ error: "Alert not sent" }, { status: 500 });
}
