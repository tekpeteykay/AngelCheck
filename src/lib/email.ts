import "server-only";
import { getContent } from "./cms";
import { fill } from "./cms/merge";
import type { Enquiry, EnquiryType } from "./db";

/**
 * Email through Resend (https://resend.com). Needs RESEND_API_KEY and EMAIL_FROM
 * (an address on a domain verified in Resend, e.g. hello@angelcheck.co.uk).
 * Without them, emails are skipped and a note is logged; the site keeps working.
 */

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

type Mail = { to: string[]; subject: string; html: string; text: string; replyTo?: string };

async function send(mail: Mail) {
  if (!emailConfigured()) {
    console.info(`[email] skipped (RESEND_API_KEY/EMAIL_FROM not set): ${mail.subject}`);
    return false;
  }
  const { settings } = await getContent();
  const from = `${settings.emails.fromName || settings.brand.name} <${process.env.EMAIL_FROM}>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: mail.to, subject: mail.subject, html: mail.html, text: mail.text, reply_to: mail.replyTo }),
    });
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
const plain = (text: string) => text.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)");

function layout(bodyHtml: string, footer: string) {
  return `<!doctype html><html><body style="margin:0;background:#eef1f8;font-family:Arial,Helvetica,sans-serif;color:#0a1638">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#081540;border-radius:18px 18px 0 0;padding:20px 28px;color:#fff;font-size:20px;font-weight:bold">Angel<span style="color:#b5e618">Check</span></div>
<div style="background:#fff;border-radius:0 0 18px 18px;padding:28px;font-size:15px;line-height:1.6">${bodyHtml}</div>
<p style="font-size:12px;color:#5b6480;padding:12px 8px;line-height:1.5">${footer}</p>
</div></body></html>`;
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

function siteBase() {
  return (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
}

/** Alert the team and confirm to the customer. Never throws. */
export async function sendSubmissionEmails(e: Pick<Enquiry, "type" | "ref" | "full_name" | "email" | "phone" | "country" | "service_area" | "service" | "relationship" | "plan_id" | "message" | "payload">) {
  try {
    const c = await getContent();
    const s = c.settings.emails;
    const form = formNames[e.type] ?? e.type;
    const vars = { name: e.full_name || e.email, form: form.toLowerCase(), ref: e.ref };
    const base = siteBase();

    // 1. Team alert
    const to = [...new Set(s.alerts.filter((a) => a.to && (a.form === "All forms" || a.form === form)).map((a) => a.to.trim()))].filter((x) => /@/.test(x));
    if (to.length) {
      const rows: [string, string | null | undefined][] = [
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
        ...Object.entries(e.payload || {}).map(([k, v]) => [k.replace(/_/g, " "), v === true ? "yes" : v === false ? "no" : String(v ?? "")] as [string, string]),
      ];
      const filled = rows.filter(([, v]) => v);
      const html = layout(
        `<p style="margin:0 0 16px;font-size:18px;font-weight:bold">${esc(fill(s.teamSubject, vars))}</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">${filled
          .map(([k, v]) => `<tr><td style="padding:6px 10px 6px 0;color:#5b6480;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(String(v)).replace(/\n/g, "<br>")}</td></tr>`)
          .join("")}</table>
<p style="margin:20px 0 0"><a href="${base}/admin/requests?q=${encodeURIComponent(e.ref)}" style="display:inline-block;background:#0c1f5b;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin</a></p>`,
        "Sent by the AngelCheck website.",
      );
      await send({ to, subject: fill(s.teamSubject, vars), html, text: filled.map(([k, v]) => `${k}: ${v}`).join("\n"), replyTo: e.email });
    }

    // 2. Customer confirmation
    if (s.sendConfirmation && e.email) {
      const t = c.forms.thanks as Record<string, string>;
      const key = e.type === "coverage-interest" ? "coverage" : e.type === "connect-interest" ? "connect" : e.type;
      const message = t[key] || t.enquiry;
      const parts = [fill(s.greeting, vars), message, fill(s.referenceLine, vars), s.signoff].filter(Boolean);
      await send({
        to: [e.email],
        subject: fill(s.confirmationSubject, vars),
        html: layout(parts.map((p) => `<p style="margin:0 0 14px">${rich(p, base)}</p>`).join(""), rich(s.footerNote, base)),
        text: [...parts, s.footerNote].map(plain).join("\n\n"),
        replyTo: c.settings.contact.emails[0]?.email,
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
