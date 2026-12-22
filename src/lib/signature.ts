// Email signature markup. Email apps need tables and inline styles, so this is plain HTML
// rather than a component. Used by the admin preview and by "Copy signature".

export type Signature = { name: string; title: string; phone: string; email: string; emergency: boolean };

// Mail apps keep pictures by address, so give the file a new name whenever the picture changes.
// The older file stays: signatures already pasted into Gmail and emails already sent load it.
export const SIGNATURE_LOGO = "/brand/ac-signature-logo-v2.gif";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FONT = "font-family:Arial,Helvetica,sans-serif";

/**
 * `base` is the public site address: the logo and link in a sent email must be absolute.
 * `stack` lets the details drop below the logo where there is no room beside it.
 * `dark` only drives the preview; mail apps recolour the copied (light) version themselves.
 */
export function signatureHtml(s: Signature, { base, region, logo, stack = false, dark = false }: { base: string; region: string; logo?: string; stack?: boolean; dark?: boolean }) {
  const ink = dark ? "#e9ecf5" : "#0a1638";
  const soft = dark ? "#b9bdc9" : "#4b5674";
  const row = (html: string, style: string) => `<tr><td style="${FONT};${style}">${html}</td></tr>`;
  const link = (href: string, text: string) => `<a href="${esc(href)}" style="color:${ink};text-decoration:none">${esc(text)}</a>`;
  const line = `font-size:13px;line-height:20px;color:${ink}`;
  const table = `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tbody>`;
  const image = `<a href="${esc(base)}"><img src="${esc(logo ?? base + SIGNATURE_LOGO)}" width="150" height="124" alt="AngelCheck" style="display:block;border:0;width:150px;height:124px;max-width:none"></a>`;
  const details =
    table +
    row(`<b>${esc(s.name)}</b>`, `font-size:18px;line-height:22px;color:${ink}`) +
    (s.title ? row(esc(s.title), `font-size:13px;line-height:18px;color:${soft}`) : "") +
    `<tr><td style="padding:8px 0">${table}<tr><td width="32" height="3" bgcolor="#b3d334" style="width:32px;height:3px;line-height:3px;font-size:1px;background-color:#b3d334">&nbsp;</td></tr></tbody></table></td></tr>` +
    (s.phone ? row(link(`tel:${s.phone.replace(/[^+\d]/g, "")}`, s.phone), line) : "") +
    row(link(`mailto:${s.email}`, s.email), line) +
    row(link(base, "Visit our website"), line) +
    row(esc(region), `font-size:13px;line-height:20px;color:${soft}`) +
    `</tbody></table>`;
  const note = s.emergency ? "AngelCheck is not an emergency service. In an emergency, call 999." : "";
  const noteStyle = `${FONT};font-size:11px;line-height:16px;color:${soft};padding-top:12px`;
  if (stack) {
    const part = (html: string) => `<div style="display:inline-block;vertical-align:middle;margin:0 16px 12px 0">${html}</div>`;
    return part(image) + part(details) + (note ? `<div style="${noteStyle}">${note}</div>` : "");
  }
  return (
    `${table}<tr><td valign="middle" style="padding:0 16px 0 0">${image}</td><td valign="middle" style="padding:0">${details}</td></tr>` +
    (note ? `<tr><td colspan="2" style="${noteStyle}">${note}</td></tr>` : "") +
    `</tbody></table>`
  );
}

export function signatureText(s: Signature, base: string) {
  return [s.name, s.title, /angelcheck/i.test(s.name) ? "" : "AngelCheck", s.phone, s.email, base, s.emergency ? "AngelCheck is not an emergency service. In an emergency, call 999." : ""].filter(Boolean).join("\n");
}
