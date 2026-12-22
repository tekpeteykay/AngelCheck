import { getContent } from "@/lib/cms";
import { NextResponse, after } from "next/server";
import { sendSubmissionEmails } from "@/lib/email";
import { pushToCrm } from "@/lib/crm";
import { insertEnquiry, type EnquiryType } from "@/lib/db";
import { clean, cleanMultiline, EMAIL_RE, normalisePhone, type FieldErrors } from "@/lib/validation";
import { clientIp, humanCheck, looksLikeBot, rateLimited } from "@/lib/spam";
import { checkCoverage } from "@/lib/coverage";

const TYPES: Record<string, EnquiryType> = {
  enquiry: "enquiry",
  welfare: "welfare",
  partnership: "partnership",
  career: "career",
  "coverage-interest": "coverage-interest",
  "connect-interest": "connect-interest",
};

function thanks(type: EnquiryType, t: Awaited<ReturnType<typeof getContent>>["forms"]["thanks"]) {
  const map: Partial<Record<EnquiryType, string>> = {
    enquiry: t.enquiry,
    welfare: t.welfare,
    partnership: t.partnership,
    career: t.career,
    "coverage-interest": t.coverage,
    "connect-interest": t.connect,
  };
  return map[type] || "Thank you.";
}

export async function POST(req: Request, ctx: RouteContext<"/api/forms/[type]">) {
  const { type: raw } = await ctx.params;
  const type = TYPES[raw];
  if (!type) return NextResponse.json({ ok: false, error: "Unknown form." }, { status: 404 });

  const content = await getContent();
  const { services: enquiryServices, relationships } = content.forms.options;
  // Only promise an email when customers are actually sent one.
  const note = content.settings.emails.sendConfirmation ? content.forms.thanks.checkEmail : "";
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  if (looksLikeBot(body)) {
    // Pretend success so bots learn nothing.
    return NextResponse.json({ ok: true, ref: "RECEIVED", message: thanks(type, content.forms.thanks), note });
  }
  if (!(await humanCheck(body["cf-turnstile-response"], clientIp(req)))) {
    return NextResponse.json({ ok: false, error: "Please complete the security check and try again." }, { status: 400 });
  }
  if (await rateLimited(clientIp(req))) {
    return NextResponse.json({ ok: false, error: "Too many submissions. Please try again a little later." }, { status: 429 });
  }

  const errors: FieldErrors = {};
  const full_name = clean(body.full_name, 120);
  const email = clean(body.email, 160).toLowerCase();
  const phoneRaw = clean(body.phone, 30);
  const phone = phoneRaw ? normalisePhone(phoneRaw) ?? "" : "";
  const country = clean(body.country, 60);
  const service_area = clean(body.service_area, 60);
  const service = clean(body.service, 60);
  const relationship = clean(body.relationship, 60);
  const message = cleanMultiline(body.message, 2000);
  const plan_id = clean(body.plan_id, 60) || null;
  const privacy = body.privacy === true;
  const marketing = body.marketing === true;

  const needsName = type !== "coverage-interest" && type !== "connect-interest";
  if (needsName && full_name.length < 2) errors.full_name = "Please enter your full name.";
  if (!EMAIL_RE.test(email)) errors.email = "Please enter a valid email address.";
  if (phoneRaw && !phone) errors.phone = "That phone number isn’t valid. Check the number of digits.";
  if (!privacy) errors.privacy = "Please confirm you have read the privacy notice.";

  const payload: Record<string, unknown> = {};

  if (type === "enquiry") {
    if (!service_area) errors.service_area = "Please enter a town or postcode district.";
    if (!enquiryServices.some((s) => s.value === service)) errors.service = "Please choose a service.";
    if (!relationships.some((r) => r.value === relationship)) errors.relationship = "Please tell us who the support is for.";
  }

  if (type === "welfare") {
    if (!service_area) errors.service_area = "Please enter the town or postcode district.";
    if (!relationships.some((r) => r.value === relationship)) errors.relationship = "Please choose your relationship.";
    if (message.length < 10) errors.message = "Please briefly describe your concern.";
    if (body.not_emergency !== true) errors.not_emergency = "Please confirm this is not an emergency.";
    payload.priority = body.priority === "priority" ? "priority" : "standard";
    payload.last_contact = clean(body.last_contact, 80);
    payload.tried = clean(body.tried, 200);
    payload.person_first_name = clean(body.person_first_name, 60);
    payload.requester_location = clean(body.requester_location, 60);
    const cov = service_area ? checkCoverage(service_area, content.settings.coverage.areas) : null;
    payload.coverage = cov?.status ?? "unknown";
  }

  if (type === "partnership") {
    payload.organisation = clean(body.organisation, 120);
    payload.org_type = clean(body.org_type, 80);
    payload.role = clean(body.role, 80);
    if (!payload.organisation) errors.organisation = "Please enter your organisation.";
    if (message.length < 10) errors.message = "Please tell us a little about what you have in mind.";
  }

  if (type === "career") {
    if (!service_area) errors.service_area = "Please enter where you are based.";
    payload.availability = clean(body.availability, 80);
    payload.experience = clean(body.experience, 80);
    payload.right_to_work = body.right_to_work === true;
    payload.driver = clean(body.driver, 40);
    if (!payload.right_to_work) errors.right_to_work = "Please confirm your right to work in the UK.";
  }

  if (type === "coverage-interest") {
    if (!service_area) errors.service_area = "Please enter your postcode district.";
  }

  if (Object.keys(errors).length) {
    return NextResponse.json({ ok: false, error: "Please check the highlighted fields.", errors }, { status: 422 });
  }

  try {
    const record = {
      type,
      full_name: full_name || null,
      email,
      phone: phone || null,
      country: country || null,
      service_area: service_area || null,
      service: service || (type === "welfare" ? "welfare-check" : type === "partnership" ? "partnership" : type === "career" ? "careers" : null),
      relationship: relationship || null,
      plan_id,
      message: message || null,
      marketing_opt_in: marketing,
      payload,
    };
    const { ref } = await insertEnquiry(record);
    after(() => Promise.all([sendSubmissionEmails({ ...record, ref }), pushToCrm(record)]));
    return NextResponse.json({ ok: true, ref, message: thanks(type, content.forms.thanks), note });
  } catch (e) {
    console.error("[forms]", e);
    return NextResponse.json(
      { ok: false, error: "Sorry, we could not save your submission. Please try again or email hello@angelcheck.co.uk." },
      { status: 500 },
    );
  }
}
