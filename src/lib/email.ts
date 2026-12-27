import "server-only";
import { getContent } from "./cms";
import { fill } from "./cms/merge";
import type { Enquiry, EnquiryType } from "./db";
import { isRtl } from "./i18n/config";
import { inEnglish, type T } from "./i18n/translate";
import { greetingName, scamSigns } from "./scam";
import { rateLimited } from "./spam";
import { signatureHtml, signatureText, type Signature } from "./signature";

/**
 * Email through Resend (https://resend.com). Needs RESEND_API_KEY and EMAIL_FROM
 * (an address on a domain verified in Resend, e.g. hello@angelcheck.org).
 * Without them, emails are skipped and a note is logged; the site keeps working.
 */

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

/** content is base64. */
export type MailFile = { filename: string; content: string };
type Mail = { to: string[]; subject: string; html: string; text: string; replyTo?: string; idempotencyKey?: string; attachments?: MailFile[]; fromName?: string; /** One of our own addresses; EMAIL_FROM when left out. */ fromEmail?: string; headers?: Record<string, string> };

const isEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);

/**
 * EMAIL_FROM may be just the address (hello@angelcheck.org) or a full sender
 * ("AngelCheck <hello@angelcheck.org>", with or without quotes). Use the address only;
 * the sender name comes from the CMS (settings.emails.fromName).
 */
function fromAddress(raw: string) {
  const v = raw.trim().replace(/^["']+|["']+$/g, "");
  const m = v.match(/<([^>]+)>/);
  const addr = (m ? m[1] : v).trim();
  return isEmail(addr) ? addr : "";
}

type Senders = { senderForm: string; from: string }[];

/** Forms can send from their own address (settings.emails.senders). Resend only accepts addresses on our verified domain. */
function formSenders(senders: Senders) {
  const domain = fromAddress(process.env.EMAIL_FROM || "").split("@")[1]?.toLowerCase();
  return senders.map((s) => ({ form: s.senderForm, email: s.from.trim().toLowerCase() })).filter((s) => {
    if (!s.email) return false;
    const ok = isEmail(s.email) && s.email.split("@")[1] === domain;
    if (!ok) console.warn(`[email] ${s.form} sender address ignored, it must be on the same domain as EMAIL_FROM: ${s.email}`);
    return ok;
  });
}

async function send(mail: Mail) {
  if (!emailConfigured()) {
    console.info(`[email] skipped (RESEND_API_KEY/EMAIL_FROM not set): ${mail.subject}`);
    return false;
  }
  const { settings } = await getContent();
  const address = mail.fromEmail || fromAddress(process.env.EMAIL_FROM || "");
  if (!address) {
    console.error(`[email] EMAIL_FROM is not a valid email address: ${process.env.EMAIL_FROM}`);
    return false;
  }
  const name = (mail.fromName || settings.emails.fromName || settings.brand.name).replace(/["<>]/g, "").trim();
  const from = name ? `${name} <${address}>` : address;
  const to = mail.to.map((t) => t.trim()).filter(isEmail);
  if (!to.length) {
    console.error(`[email] no valid recipients for "${mail.subject}": ${mail.to.join(", ")}`);
    return false;
  }
  const replyTo = mail.replyTo && isEmail(mail.replyTo.trim()) ? mail.replyTo.trim() : undefined;
  // Brand header. By default it is one picture (logo on a navy banner with rounded top
  // corners), because Gmail's dark mode recolours backgrounds but never pictures.
  // A custom logo from the CMS sits on a navy cell instead.
  const abs = (p: string) => (/^https?:\/\//.test(p) ? p : siteBase() + (p.startsWith("/") ? "" : "/") + p);
  const custom = settings.emails.logoForEmails;
  const alt = esc(settings.brand.name);
  const header = custom
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#081540" style="background-color:#081540;border-radius:18px 18px 0 0;border-collapse:separate"><tr><td bgcolor="#081540" style="background-color:#081540;border-radius:18px 18px 0 0;padding:16px 22px"><img src="${esc(abs(custom))}" alt="${alt}" width="172" style="display:block;width:172px;max-width:172px;height:auto;border:0"></td></tr></table>`
    : `<img src="${esc(abs("/brand/ac-email-header.png"))}" alt="${alt}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0">`;
  mail = { ...mail, to, replyTo, html: mail.html.replace("%%BRAND_HEADER%%", header) };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(mail.idempotencyKey ? { "Idempotency-Key": mail.idempotencyKey } : {}) },
      body: JSON.stringify({ from, to: mail.to, subject: mail.subject, html: mail.html, text: mail.text, reply_to: mail.replyTo, attachments: mail.attachments?.length ? mail.attachments : undefined, headers: mail.headers }),
    });
    if (res.status === 409 && mail.idempotencyKey) return true; // this exact alert was already sent
    if (!res.ok) console.error("[email] Resend error", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[email] failed", e);
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** CMS text to email HTML: **bold**, [links](/x) and new lines. */
function rich(text: string, base: string) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, href) => {
      const url = href.startsWith("/") ? base + href : href;
      return /^(https?:|mailto:|tel:)/.test(url) ? `<a href="${esc(url)}" style="color:#132c7a">${label}</a>` : label;
    })
    .replace(/\n/g, "<br>");
}
const plain = (text: string) => text.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => `${label} (${href.startsWith("/") ? siteBase() : ""}${href})`);

function layout(bodyHtml: string, footer: string, t: T = inEnglish) {
  return `<!doctype html><html lang="${t.lang}" dir="${isRtl(t.lang) ? "rtl" : "ltr"}"><body style="margin:0;background:#eef1f8;font-family:Arial,Helvetica,sans-serif;color:#0a1638">
<div style="max-width:560px;margin:0 auto;padding:24px">
%%BRAND_HEADER%%
<div style="background:#fff;border-radius:0 0 18px 18px;padding:28px;font-size:15px;line-height:1.6">${bodyHtml}</div>
<p style="font-size:12px;color:#5b6480;padding:12px 8px;line-height:1.5">${footer}</p>
</div></body></html>`;
}

/** "Hello Sarah," in their language. `greeting` is the wording from the CMS, for English. */
function helloTo(name: string | null | undefined, t: T, greeting = "Hello {name},") {
  const first = greetingName(name);
  return first ? t(greeting, { name: first }) : t.lang === "en" ? fill(greeting, { name: "there" }) : t("Hello there,");
}

const formNames: Record<EnquiryType, string> = {
  enquiry: "Enquiry",
  booking: "Online booking",
  welfare: "Welfare check",
  partnership: "Partnership",
  career: "Careers",
  "coverage-interest": "Coverage interest",
  "connect-interest": "Connect interest",
  newsletter: "Newsletter",
};

export function siteBase() {
  return (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
}

/** Where a request was made. Requests from the app carry a mark in their extra details. */
export type Source = "app" | "website";
export const sourceOf = (payload: Enquiry["payload"] | null | undefined): Source => (payload?.booked_in || payload?.from === "app" ? "app" : "website");

/**
 * The team replies to these from their own mail app, which quotes the whole email back to the
 * customer. So it holds only the customer's own words: no header, buttons, details or footer.
 * Anything for the team goes in an attached file, which replies leave out. `via` only changes the sender's
 * name ("Sarah Whitlock via app"), so the team sees where it came from without opening it.
 */
function fromCustomer(name: string, via: string, words: string) {
  // Characters with a meaning in address headers (as in "Doe, Jane") could get the email refused.
  const safe = name.replace(/[()<>[\]:;@\\,."\s]+/g, " ").trim().slice(0, 60) || "Customer";
  return {
    fromName: `${safe} via ${via}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5">${esc(words).replace(/\r?\n/g, "<br>")}</div>`,
    text: words,
  };
}

/** The sign-off and team signature under our automatic emails to customers. */
function teamSignoff(c: Awaited<ReturnType<typeof getContent>>, t: T, replyTo: string | undefined) {
  const s = c.settings.emails;
  const base = siteBase();
  const teamName = s.teamSignatureName.trim();
  // The footer already carries the emergency note, so the signature leaves it out.
  const signature: Signature | null =
    s.teamSignature && teamName ? { name: t(teamName), title: t(s.teamSignatureLine.trim()), phone: "", email: replyTo || fromAddress(process.env.EMAIL_FROM || ""), emergency: false } : null;
  return {
    signoff: signature ? withoutName(t(s.signoff), t(teamName)) : t(s.signoff),
    // On phones the email's card is too narrow for the logo and details side by side.
    html: signature ? `<div style="margin-top:20px">${signatureHtml(signature, { base, region: c.settings.brand.region, stack: true })}</div>` : "",
    text: signature ? signatureText(signature, base) : "",
  };
}

/** The sign-off without its last line when that is the name the signature shows right below it. */
function withoutName(signoff: string, name: string) {
  const lines = signoff.trimEnd().split("\n");
  return lines.at(-1)!.trim().toLowerCase() === name.toLowerCase() ? lines.slice(0, -1).join("\n") : signoff;
}

/** Alert the team and confirm to the customer. Never throws. */
export async function sendSubmissionEmails(e: Pick<Enquiry, "type" | "ref" | "full_name" | "email" | "phone" | "country" | "service_area" | "service" | "relationship" | "plan_id" | "message" | "payload">, { confirm = true, t = inEnglish }: { /** False when the customer has already been told another way. */ confirm?: boolean; /** The customer's language. The team's copy is always in English. */ t?: T } = {}) {
  try {
    const c = await getContent();
    const s = c.settings.emails;
    const form = formNames[e.type] ?? e.type;
    const vars = { name: e.full_name || e.email, form: form.toLowerCase(), ref: e.ref };
    // Customers only ever see their name back if it looks like a name: see greetingName().
    const safeVars = { ...vars, name: greetingName(e.full_name) || "there" };
    const base = siteBase();
    const fromEmail = formSenders(s.senders).find((x) => x.form === form)?.email;

    // 1. Team alert
    const to = [...new Set(s.alerts.filter((a) => a.to && (a.form === "All forms" || a.form === form)).map((a) => a.to.trim()))].filter((x) => /@/.test(x));
    if (to.length) {
      const source = sourceOf(e.payload);
      const rows: [string, string | null | undefined][] = [
        ["Sent from", source === "app" ? "The AngelCheck Connect app" : "The website"],
        ["Form", form],
        ["Reference", e.ref],
        ["Name", e.full_name],
        ["Email", e.email],
        ["Phone", e.phone],
        ["Country", e.country],
        ["Area", e.service_area],
        ["Service", e.service],
        ["Who for", e.relationship],
        ["Plan", e.plan_id],
        ["Message", e.message],
        ...Object.entries(e.payload || {}).filter(([k]) => k !== "booked_in" && k !== "from").map(([k, v]) => [k.replace(/_/g, " "), v === true ? "yes" : v === false ? "no" : String(v ?? "")] as [string, string]),
      ];
      const filled = rows.filter(([, v]) => v);
      const name = e.full_name || e.email;
      const signs = scamSigns(e);
      const warning = signs.length ? ["CHECK FIRST: this could be a scam or spam.", ...signs.map((w) => `- ${w}`), "Don’t open links, send money or share details until you’re sure who it’s from.", ""] : [];
      const details = [...warning, ...filled.map(([k, v]) => `${k}: ${v}`), "", `Open in admin: ${base}/admin/requests?q=${encodeURIComponent(e.ref)}`].join("\r\n");
      const urgent = e.payload?.priority === "priority" ? "PRIORITY - " : signs.length ? "CHECK FIRST - " : "";
      await send({
        to,
        fromEmail,
        ...fromCustomer(name, source, e.message || `${form} form sent from the ${c.settings.brand.name} ${source}.`),
        subject: fill(s.alertSubject, { ...vars, form }),
        // The byte order mark makes phones show accented names correctly.
        attachments: [{ filename: `${urgent}${source === "app" ? "App" : "Website"} - Customer details ${e.ref}.txt`, content: Buffer.from("\uFEFF" + details).toString("base64") }],
        replyTo: e.email,
      });
    }

    // 2. Customer confirmation
    // At most 3 an hour to one address, so nobody can use our forms to flood a stranger's inbox.
    if (confirm && s.sendConfirmation && e.email && !(await rateLimited(e.email, 3, 60 * 60 * 1000, "confirm"))) {
      const thanks = c.forms.thanks as Record<string, string>;
      const key = e.type === "coverage-interest" ? "coverage" : e.type === "connect-interest" ? "connect" : e.type;
      const message = t(thanks[key] || thanks.enquiry);
      const replyTo = fromEmail ?? c.settings.contact.emails[0]?.email;
      const end = teamSignoff(c, t, replyTo);
      const parts = [helloTo(e.full_name, t, s.greeting), message, t(s.referenceLine, safeVars), end.signoff].filter(Boolean);
      await send({
        to: [e.email],
        fromEmail,
        subject: t(s.confirmationSubject, safeVars),
        html: layout(parts.map((p) => `<p style="margin:0 0 14px">${rich(p, base)}</p>`).join("") + end.html, rich(t(s.footerNote), base), t),
        text: [...parts.map(plain), end.text, plain(t(s.footerNote))].filter(Boolean).join("\n\n"),
        replyTo,
      });
    }
  } catch (err) {
    console.error("[email] submission emails failed", err);
  }
}

export async function sendPasswordReset(to: string, name: string, link: string) {
  const { settings } = await getContent();
  const s = settings.emails;
  const html = layout(
    `<p style="margin:0 0 14px">${rich(fill(s.greeting, { name, form: "", ref: "" }), siteBase())}</p>
<p style="margin:0 0 20px">${rich(s.resetText, siteBase())}</p>
<p style="margin:0"><a href="${esc(link)}" style="display:inline-block;background:#b5e618;color:#081540;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(s.resetButton)}</a></p>`,
    "AngelCheck admin",
  );
  return send({ to: [to], subject: s.resetSubject, html, text: `${plain(s.resetText)}\n\n${link}` });
}

const button = (href: string, label: string) =>
  `<p style="margin:20px 0 0"><a href="${esc(href)}" style="display:inline-block;background:#b5e618;color:#081540;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(label)}</a></p>`;

/** Team addresses for a form, falling back to the “All forms” address. */
async function teamAddresses(form: string) {
  const s = (await getContent()).settings.emails;
  return [...new Set(s.alerts.filter((a) => a.to && (a.form === "All forms" || a.form === form)).map((a) => a.to.trim()))].filter((x) => /@/.test(x));
}

/** Customer email after a payment, with their billing page link. Never throws. */
export async function sendPaymentConfirmation(to: string, name: string, plan: string, billingUrl: string | null, t: T = inEnglish) {
  try {
    const c = await getContent();
    const s = c.settings.emails;
    const base = siteBase();
    const vars = { name: greetingName(name) || "there", plan: t(plan), form: "", ref: "" };
    const body = [helloTo(name, t, s.greeting), t(s.paidText, vars), billingUrl ? t(s.billingNote) : "", t(s.signoff)].filter(Boolean);
    await send({
      to: [to],
      subject: t(s.paidSubject),
      html: layout(body.map((p) => `<p style="margin:0 0 14px">${rich(p, base)}</p>`).join("") + (billingUrl ? button(billingUrl, t(s.billingButton)) : ""), rich(t(s.footerNote), base), t),
      text: [...body, billingUrl ?? "", t(s.footerNote)].filter(Boolean).map(plain).join("\n\n"),
      replyTo: c.settings.contact.emails[0]?.email,
    });
  } catch (e) {
    console.error("[email] payment confirmation failed", e);
  }
}

/** Customer email when a renewal payment fails, with the link to update their card. Never throws. */
export async function sendPaymentFailed(to: string, name: string, plan: string, billingUrl: string | null, t: T = inEnglish) {
  try {
    const c = await getContent();
    const s = c.settings.emails;
    const base = siteBase();
    const vars = { name: greetingName(name) || "there", plan: t(plan), form: "", ref: "" };
    const body = [helloTo(name, t, s.greeting), t(s.failedText, vars), t(s.signoff)];
    await send({
      to: [to],
      subject: t(s.failedSubject),
      html: layout(body.map((p) => `<p style="margin:0 0 14px">${rich(p, base)}</p>`).join("") + (billingUrl ? button(billingUrl, t(s.billingButton)) : ""), rich(t(s.footerNote), base), t),
      text: [...body, billingUrl ?? ""].filter(Boolean).map(plain).join("\n\n"),
      replyTo: c.settings.contact.emails[0]?.email,
    });
  } catch (e) {
    console.error("[email] payment failed email failed", e);
  }
}

/** Sends a customer the billing pages for their paid plans (from the /billing form). Never throws. */
export async function sendBillingLinks(to: string, links: { plan: string; url: string }[]) {
  try {
    const c = await getContent();
    const s = c.settings.emails;
    const base = siteBase();
    await send({
      to: [to],
      subject: s.linksSubject,
      html: layout(
        `<p style="margin:0 0 14px">${rich(s.linksText, base)}</p>` + links.map((l) => `<p style="margin:0 0 6px;font-weight:bold">${esc(l.plan)}</p>${button(l.url, s.billingButton)}`).join('<div style="height:14px"></div>'),
        rich(s.footerNote, base),
      ),
      text: [plain(s.linksText), ...links.map((l) => `${l.plan}: ${l.url}`)].join("\n\n"),
      replyTo: c.settings.contact.emails[0]?.email,
    });
  } catch (e) {
    console.error("[email] billing links failed", e);
  }
}

/** Alerts the bookings team about a payment event (paid, failed, refunded, cancelled…). Never throws. */
export async function sendPaymentAlert(event: string, rows: [string, string | null | undefined][], source: Source | null) {
  try {
    const { emails: s, brand } = (await getContent()).settings;
    const to = await teamAddresses("Online booking");
    if (!to.length) return;
    const name = rows.find(([k]) => k === "Customer")?.[1] || "customer";
    const subject = fill(s.teamPaymentSubject, { event, name, form: "", ref: "" });
    const filled = rows.concat([["Booked in", source && (source === "app" ? "The AngelCheck Connect app" : "The website")]]).filter(([, v]) => v);
    const html = layout(
      `<p style="margin:0 0 16px;font-size:18px;font-weight:bold">${esc(subject)}</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">${filled.map(([k, v]) => `<tr><td style="padding:6px 10px 6px 0;color:#5b6480;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(String(v))}</td></tr>`).join("")}</table>
<p style="margin:20px 0 0"><a href="${siteBase()}/admin/payments" style="display:inline-block;background:#0c1f5b;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open payments</a></p>`,
      "Sent by the AngelCheck website.",
    );
    await send({ to, fromName: source ? `${brand.name} ${source}` : undefined, subject, html, text: filled.map(([k, v]) => `${k}: ${v}`).join("\n") });
  } catch (e) {
    console.error("[email] payment alert failed", e);
  }
}

/** Tells an admin about a change to their login. With nobody named (the master login) it goes to the error alerts address. Never throws. */
export async function sendSecurityNotice(user: { email: string; name: string } | null, what: string) {
  try {
    const s = (await getContent()).settings.emails;
    const to = user ? [user.email] : s.errorAlertsTo?.trim() && /@/.test(s.errorAlertsTo) ? [s.errorAlertsTo.trim()] : await teamAddresses("All forms");
    if (!to.length) return;
    const when = new Date().toLocaleString("en-GB", { timeZone: "Europe/London", dateStyle: "full", timeStyle: "short" });
    const advice = user
      ? "If this was you, there’s nothing to do. If it wasn’t, use “Forgot your password?” on the admin sign-in page straight away. That signs out every device. Then tell the site owner."
      : "If this was you or someone you trust, there’s nothing to do. If it wasn’t, change ADMIN_PASSWORD in Vercel straight away and redeploy. That signs out every device.";
    const lines = [`Hello ${(user && greetingName(user.name)) || "there"},`, what, `When: ${when} (UK time)`, advice];
    await send({
      to,
      subject: "AngelCheck admin: security notice",
      html: layout(lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join(""), "AngelCheck admin. This email has no links on purpose: open the admin yourself, the way you normally do."),
      text: lines.join("\n\n"),
    });
  } catch (e) {
    console.error("[email] security notice failed", e);
  }
}

/** Tells the team the website hit an error. Never throws. */
export async function sendErrorAlert(summary: string, rows: [string, string][]) {
  try {
    const s = (await getContent()).settings.emails;
    const to = s.errorAlertsTo?.trim() && /@/.test(s.errorAlertsTo) ? [s.errorAlertsTo.trim()] : await teamAddresses("All forms");
    if (!to.length) return;
    const html = layout(
      `<p style="margin:0 0 12px;font-size:18px;font-weight:bold">The website hit an error</p><p style="margin:0 0 16px">${esc(summary)}</p>
<table style="width:100%;border-collapse:collapse;font-size:13px">${rows.map(([k, v]) => `<tr><td style="padding:5px 10px 5px 0;color:#5b6480;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:5px 0;word-break:break-all">${esc(v)}</td></tr>`).join("")}</table>
<p style="margin:16px 0 0;font-size:13px;color:#5b6480">More detail is in the Vercel project’s logs. Further errors of the same kind are held back for 30 minutes.</p>`,
      "Sent by the AngelCheck website.",
    );
    await send({ to, subject: `Website error: ${summary.slice(0, 80)}`, html, text: [summary, ...rows.map(([k, v]) => `${k}: ${v}`)].join("\n") });
  } catch (e) {
    console.error("[email] error alert failed", e);
  }
}

export type InboxMail = { id: string; from: string; to: string[]; replyTo?: string; subject: string; /** null when the text could not be read. */ body: string | null; messageId?: string | null; files: MailFile[]; notAttached: string[] };

/** "Jane <jane@x.com>" or "jane@x.com" to its parts. */
function parseSender(raw: string) {
  const address = (raw.match(/<([^<>]+)>\s*$/)?.[1] ?? raw).trim();
  const name = raw.replace(/<[^<>]*>\s*$/, "").trim().replace(/^"|"$/g, "");
  return { address, name: name || address };
}

/**
 * Passes on an email a customer sent straight to one of our inboxes (hello@…, careers@…), under their own subject.
 * Returns false only when it should be tried again.
 */
export async function sendInboxAlert(m: InboxMail): Promise<boolean> {
  const { settings } = await getContent();
  const senders = formSenders(settings.emails.senders).map((s) => s.email);
  const own = new Set([fromAddress(process.env.EMAIL_FROM || "").toLowerCase(), ...senders]);
  const sender = parseSender(m.from);
  // Never alert about our own mail, and never send an alert into the inbox itself: either would loop.
  if (own.has(sender.address.toLowerCase())) return true;
  const writtenTo = m.to.map((t) => parseSender(t).address.toLowerCase());
  const inboxes = new Set([...own, ...writtenTo]);
  // The alert comes from the address the customer wrote to, so the team can tell careers@ mail from hello@ mail.
  const fromEmail = writtenTo.find((t) => senders.includes(t));
  const to = (await teamAddresses("Emails to your inbox")).filter((t) => !inboxes.has(t.toLowerCase()));
  if (!to.length) {
    console.error("[email] inbox alert has nobody to go to: set an address outside the inbox in Settings › Emails");
    return true;
  }
  const text = m.body ?? "[The message text could not be shown here]";
  const body = text.length > 50000 ? text.slice(0, 50000) + "…" : text;
  const mail = (missing: string[]) => {
    const parts = [body, missing.length ? `[Not included here: ${missing.join(", ")}]` : ""].filter(Boolean).join("\n\n") || "[No message]";
    return {
      to,
      fromEmail,
      ...fromCustomer(sender.name, settings.brand.name, parts),
      subject: m.subject.replace(/\s+/g, " ").trim().slice(0, 200) || "(no subject)",
      replyTo: m.replyTo ? parseSender(m.replyTo).address : sender.address,
      // Keeps the team's reply in the customer's own conversation.
      headers: m.messageId ? { "In-Reply-To": m.messageId, References: m.messageId } : undefined,
    };
  };
  if (await send({ ...mail(m.notAttached), attachments: m.files, idempotencyKey: `inbox-alert/${m.id}` })) return true;
  if (!m.files.length) return false;
  // A file may be the reason it was refused, so send the message without the files rather than lose it.
  return send({ ...mail([...m.files.map((f) => f.filename), ...m.notAttached]), idempotencyKey: `inbox-alert-no-files/${m.id}` });
}

/** What decides whether an email gets an automatic reply. Header names are in small letters; null when they couldn't be read. */
export type Incoming = Pick<InboxMail, "id" | "from" | "to" | "replyTo" | "subject" | "body" | "messageId"> & { headers: Record<string, string> | null; /** The sender's address was checked and is fake. */ forged: boolean };

const ROBOT = /^(no-?_?\.?reply|do-?_?\.?not-?_?\.?reply|mailer-daemon|postmaster|bounces?|notifications?|newsletters?|alerts?|auto(mated|reply)?)([-+._\d]|@)/i;
const ROBOT_SUBJECT = /^\s*(auto(matic)?[ -]?(reply|response)|out of (the )?office|undeliver(able|ed)|delivery (status|failure)|returned mail|mail delivery|failure notice)/i;

/** Why an email shouldn't get an automatic reply, or null when it should. Answering another machine could go back and forth for ever. */
export function noAutoReply(m: Incoming, ours: string[]): string | null {
  const from = parseSender(m.from).address.toLowerCase();
  const answerTo = (m.replyTo ? parseSender(m.replyTo).address : from).toLowerCase();
  const h = m.headers ?? {};
  const domain = ours[0]?.split("@")[1];
  if (!isEmail(from)) return "no address";
  if (domain && [from, answerTo].some((a) => a.endsWith(`@${domain}`))) return "from us";
  // Replying somewhere other than where it came from is how a stranger could be sent our emails.
  if (answerTo !== from) return "different reply address";
  if (!m.to.some((t) => ours.includes(parseSender(t).address.toLowerCase()))) return "not written to us";
  if (m.forged) return "fake sender";
  if (ROBOT.test(from) || ROBOT_SUBJECT.test(m.subject)) return "automatic email";
  if ((h["auto-submitted"] && !/^no\b/i.test(h["auto-submitted"])) || h["x-autoreply"] || h["x-autorespond"] || h["x-auto-response-suppress"] || h["list-id"] || h["list-unsubscribe"] || /bulk|list|junk|auto/i.test(h.precedence ?? "") || h["return-path"]?.trim() === "<>") return "automatic email";
  // A person already talking to the team doesn't need telling that their email arrived.
  if (h["in-reply-to"] || /^\s*(re|aw|sv|antw)\s*:/i.test(m.subject)) return "part of a conversation";
  if (scamSigns({ type: "email", message: `${m.subject}\n${m.body ?? ""}` }).length) return "could be a scam";
  return null;
}

/** The helpful answers that fit an email: those with one of their words in it, in the order they are listed. Two at most. */
export function topicAnswers(topics: { words: string; answer: string }[], text: string): string[] {
  const letters = (s: string) => ` ${s.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const said = letters(text);
  return topics.filter((t) => t.answer.trim() && t.words.split(",").some((w) => letters(w).trim() && said.includes(letters(w)))).slice(0, 2).map((t) => t.answer);
}

/** Most automatic replies in a day, so a flood of email can't use up the day's sending limit and stop sign-in codes. */
const REPLIES_A_DAY = 25;

/** Tells someone who emailed one of our addresses that it arrived, with an answer or two that may help. One a day to each person. Returns what happened. */
export async function sendAutoReply(m: Incoming): Promise<{ sent: boolean; why?: string }> {
  try {
    const c = await getContent();
    const { emails: s, autoReply: a } = c.settings;
    const main = fromAddress(process.env.EMAIL_FROM || "").toLowerCase();
    const senders = formSenders(s.senders).map((x) => x.email);
    const why = noAutoReply(m, [main, ...senders]);
    if (why) return { sent: false, why };
    const sender = parseSender(m.from);
    const day = 24 * 60 * 60 * 1000;
    if (await rateLimited(sender.address.toLowerCase(), 1, day, "auto-reply")) return { sent: false, why: "already had one today" };
    if (await rateLimited("everyone", REPLIES_A_DAY, day, "auto-reply-all")) return { sent: false, why: "daily limit" };
    const base = siteBase();
    const us = m.to.map((t) => parseSender(t).address.toLowerCase()).find((t) => senders.includes(t)) ?? main;
    const end = teamSignoff(c, inEnglish, us);
    // Nothing the sender typed goes back out, apart from a name that looks like one.
    const parts = [helloTo(sender.name === sender.address ? "" : sender.name, inEnglish, s.greeting), a.text, ...topicAnswers(a.topics, `${m.subject}\n${m.body ?? ""}`), end.signoff].filter((p) => p.trim());
    const sent = await send({
      to: [sender.address],
      fromEmail: us,
      subject: a.subject,
      html: layout(parts.map((p) => `<p style="margin:0 0 14px">${rich(p, base)}</p>`).join("") + end.html, rich(s.footerNote, base)),
      text: [...parts.map(plain), end.text, plain(s.footerNote)].filter(Boolean).join("\n\n"),
      replyTo: us,
      idempotencyKey: `auto-reply/${m.id}`,
      // Marks it as automatic, so other people's out-of-office replies leave it alone.
      headers: { "Auto-Submitted": "auto-replied", "X-Auto-Response-Suppress": "All", ...(m.messageId ? { "In-Reply-To": m.messageId, References: m.messageId } : {}) },
    });
    return sent ? { sent } : { sent, why: "not accepted" };
  } catch (e) {
    console.error("[email] automatic reply failed", e);
    return { sent: false, why: "error" };
  }
}

/** The office's weekly or monthly report, with the full version attached. Totals only, never anyone's name. */
export async function sendOfficeReport(m: { title: string; label: string; rows: { label: string; value: string; before: string }[]; look: string[]; url: string; pdf: MailFile; key?: string }): Promise<boolean> {
  const to = await teamAddresses("Online booking");
  if (!to.length) return false;
  const row = (r: (typeof m.rows)[number]) => `<tr><td style="padding:7px 10px 7px 0;border-top:1px solid #e3e8f4">${esc(r.label)}</td><td style="padding:7px 0;border-top:1px solid #e3e8f4;text-align:right;font-weight:bold;white-space:nowrap">${esc(r.value)}</td><td style="padding:7px 0 7px 14px;border-top:1px solid #e3e8f4;text-align:right;color:#5b6480;white-space:nowrap">${esc(r.before)}</td></tr>`;
  return send({
    to,
    subject: `AngelCheck: ${m.title}, ${m.label}`,
    html: layout(
      `<p style="margin:0;font-size:18px;font-weight:bold">${esc(m.title)}</p><p style="margin:2px 0 16px;color:#5b6480">${esc(m.label)}</p>
<table style="width:100%;border-collapse:collapse;font-size:14px"><tr><td></td><td></td><td style="padding:0 0 6px 14px;text-align:right;color:#5b6480;font-size:12.5px">Before</td></tr>${m.rows.map(row).join("")}</table>
${m.look.length ? `<p style="margin:22px 0 6px;font-size:16px;font-weight:bold">Worth a look</p><ul style="margin:0;padding:0 0 0 20px">${m.look.map((l) => `<li style="margin:0 0 4px">${esc(l)}</li>`).join("")}</ul>` : ""}${button(m.url, "Open all reports")}`,
      "Sent automatically by AngelCheck. You can switch it off in the admin, under Automations.",
    ),
    text: [m.title, m.label, ...m.rows.map((r) => `${r.label}: ${r.value} (before: ${r.before})`), ...m.look, m.url].join("\n"),
    attachments: [m.pdf],
    idempotencyKey: m.key,
  });
}

// ---------- AngelCheck Connect (the app) ----------

/** The 6-digit code for signing in to the app. The code is in the subject so it can be read from the phone's notification. */
export async function sendAppCode(to: string, code: string, minutes: number, t: T) {
  const c = await getContent();
  const lines = [t("Your AngelCheck Connect code is:"), t("It works for {n} minutes. Type it into the app to sign in.", { n: minutes }), t("Didn’t ask for this? You can ignore this email. Never share this code with anyone. AngelCheck will never ask you for it.")];
  return send({
    to: [to],
    subject: t("{code} is your AngelCheck code", { code }),
    html: layout(
      `<p style="margin:0 0 10px">${esc(lines[0])}</p><p style="margin:0 0 14px;font-size:34px;font-weight:bold;letter-spacing:8px;color:#081540"><span dir="ltr">${code}</span></p>${lines.slice(1).map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join("")}`,
      rich(t(c.settings.emails.footerNote), siteBase()),
      t,
    ),
    text: [lines[0], code, ...lines.slice(1)].join("\n\n"),
  });
}

/** Invites someone to join the team. The link signs them in to the app, never to the website admin. Returns whether it was sent. */
export async function sendTeamInvite(m: { to: string; name: string; by: string; office: boolean; link: string; days: number; t: T }): Promise<boolean> {
  try {
    const c = await getContent();
    const { t } = m;
    const hello = helloTo(m.name, t);
    const by = greetingName(m.by) || t("The AngelCheck team");
    const lines = [
      m.office ? t("{name} has invited you to join AngelCheck as part of the office team.", { name: by }) : t("{name} has invited you to join AngelCheck as a visitor.", { name: by }),
      m.office ? t("You’ll use the AngelCheck Connect app to look after visits, visitors and clients.") : t("You’ll use the AngelCheck Connect app to see your visits and share how they went. We check everyone before their first visit, so please have your ID ready."),
    ];
    const after = [t("This link is just for you and works for {n} days. Please don’t pass it on.", { n: m.days }), t("Next time, sign in to the app with this email address and we’ll send you a code. There’s no password to remember."), t("Not expecting this? You can ignore this email. AngelCheck will never ask for your bank details or a password by email.")];
    const p = (l: string) => `<p style="margin:14px 0 0">${esc(l)}</p>`;
    return await send({
      to: [m.to],
      subject: t("You’re invited to join the AngelCheck team"),
      html: layout(`<p style="margin:0">${esc(hello)}</p>${lines.map(p).join("")}${button(m.link, t("Join the team"))}${after.map(p).join("")}`, rich(t(c.settings.emails.footerNote), siteBase()), t),
      text: [hello, ...lines, `${t("Join the team")}: ${m.link}`, ...after].join("\n\n"),
      replyTo: c.settings.contact.emails[0]?.email,
    });
  } catch (e) {
    console.error("[email] team invite failed", e);
    return false;
  }
}

type AppMail = { title: string; text: string; url: string };

/** News from the app: a visit is confirmed, finished, changed… Never throws. */
export async function sendAppEmail(m: AppMail & { to: string; name: string; button: string; t: T }) {
  try {
    const c = await getContent();
    const { t } = m;
    const hello = helloTo(m.name, t);
    await send({
      to: [m.to],
      subject: m.title,
      html: layout(`<p style="margin:0 0 14px">${esc(hello)}</p><p style="margin:0 0 8px;font-size:18px;font-weight:bold">${esc(m.title)}</p><p style="margin:0">${esc(m.text)}</p>${button(m.url, m.button)}`, `${esc(t("You can turn these emails off in the app, under You."))} ${rich(t(c.settings.emails.footerNote), siteBase())}`, t),
      text: [hello, m.title, m.text, m.url].join("\n\n"),
      replyTo: c.settings.contact.emails[0]?.email,
    });
  } catch (e) {
    console.error("[email] app email failed", e);
  }
}

/** For someone who booked on the website and never paid. Returns whether it was sent. */
export async function sendFinishBooking(m: { to: string; name: string | null; url: string; key: string }): Promise<boolean> {
  const c = await getContent();
  const replyTo = c.settings.contact.emails[0]?.email;
  const sign = teamSignoff(c, inEnglish, replyTo);
  const hello = helloTo(m.name, inEnglish);
  const words = ["Thank you for choosing AngelCheck. Your booking is saved, but it hasn’t been paid for yet, so we haven’t arranged a visitor.", "You can carry on from where you stopped. If you’ve changed your mind, you don’t need to do anything, and we won’t remind you again."];
  return send({
    to: [m.to],
    subject: "Your AngelCheck booking isn’t finished yet",
    html: layout(`<p style="margin:0 0 14px">${esc(hello)}</p>${words.map((w) => `<p style="margin:0 0 14px">${esc(w)}</p>`).join("")}${button(m.url, "Finish booking")}<p style="margin:20px 0 0">${rich(sign.signoff, siteBase())}</p>${sign.html}`, rich(c.settings.emails.footerNote, siteBase())),
    text: [hello, ...words, m.url, plain(sign.signoff), sign.text].filter(Boolean).join("\n\n"),
    replyTo,
    idempotencyKey: m.key,
  });
}

/** App news for the office, sent to the bookings addresses in Settings › Emails. Never throws. */
export async function sendAppTeamEmail(m: AppMail) {
  try {
    const to = await teamAddresses("Online booking");
    if (!to.length) return;
    await send({ to, fromName: `${(await getContent()).settings.brand.name} app`, subject: `AngelCheck Connect: ${m.title}`, html: layout(`<p style="margin:0 0 8px;font-size:18px;font-weight:bold">${esc(m.title)}</p><p style="margin:0">${esc(m.text)}</p>${button(m.url, "Open in the app")}`, "Sent by AngelCheck Connect."), text: [m.title, m.text, m.url].join("\n\n") });
  } catch (e) {
    console.error("[email] app team email failed", e);
  }
}

/** The team's daily round-up of the app: what needs doing, then the news. Sending it twice in a day has no effect. Returns whether it was sent. */
export async function sendAppSummary(m: { day: string; date: string; url: string; parts: { title: string; lines: string[] }[] }): Promise<boolean> {
  const to = await teamAddresses("Online booking");
  if (!to.length) return false;
  const part = (p: (typeof m.parts)[number]) =>
    `<p style="margin:20px 0 6px;font-size:16px;font-weight:bold">${esc(p.title)}</p><ul style="margin:0;padding:0 0 0 20px">${p.lines.map((l) => `<li style="margin:0 0 4px">${esc(l)}</li>`).join("")}</ul>`;
  return send({
    to,
    fromName: `${(await getContent()).settings.brand.name} app`,
    subject: `AngelCheck Connect: your summary for ${m.day}`,
    html: layout(`<p style="margin:0;font-size:18px;font-weight:bold">Your summary for ${esc(m.day)}</p>${m.parts.map(part).join("")}${button(m.url, "Open the app")}`, "Sent once a day by AngelCheck Connect. Cancelled visits, worries and anything urgent are still emailed straight away."),
    text: [...m.parts.map((p) => [p.title, ...p.lines.map((l) => `- ${l}`)].join("\n")), m.url].join("\n\n"),
    idempotencyKey: `app-summary/${m.date}`,
  });
}
