import type { Enquiry } from "./db";

/**
 * Optional HubSpot CRM hand-off. When HUBSPOT_ACCESS_TOKEN is set (a HubSpot private app token with
 * the crm.objects.contacts.write scope), each form or booking creates or updates the person's contact
 * in HubSpot, matched by email. Only the basic contact details are sent (minimal data collection);
 * the full request stays in the AngelCheck admin. Without the token this does nothing.
 */
export function crmConfigured() {
  return !!process.env.HUBSPOT_ACCESS_TOKEN?.trim();
}

export async function pushToCrm(e: Pick<Enquiry, "email" | "full_name" | "phone" | "country">) {
  const token = process.env.HUBSPOT_ACCESS_TOKEN?.trim();
  const email = e.email?.trim().toLowerCase();
  if (!token || !email) return;
  const [firstname, ...rest] = (e.full_name || "").trim().split(/\s+/);
  const properties: Record<string, string> = { email };
  if (firstname) properties.firstname = firstname;
  if (rest.length) properties.lastname = rest.join(" ");
  if (e.phone) properties.phone = e.phone;
  if (e.country) properties.country = e.country;
  try {
    const r = await fetch("https://api.hubapi.com/crm/v3/objects/contacts/batch/upsert", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ inputs: [{ idProperty: "email", id: email, properties }] }),
    });
    if (!r.ok) console.error("[crm] HubSpot refused the contact:", r.status, (await r.text()).slice(0, 300));
  } catch (err) {
    console.error("[crm] HubSpot request failed:", err);
  }
}
