import { getContent } from "@/lib/cms";
import { NextResponse, after } from "next/server";
import { sendSubmissionEmails } from "@/lib/email";
import { pushToCrm } from "@/lib/crm";
import { countFoundingCustomers, createPaymentLink, getPlan, insertEnquiry } from "@/lib/db";
import { createCheckoutSession, isBookable } from "@/lib/checkout";
import { isLang } from "@/lib/i18n/config";
import { checkVisitPostcode, fullPostcode } from "@/lib/coverage";
import { FOUNDING_CUSTOMER_LIMIT } from "@/lib/pricing";
import { clean, cleanMultiline, EMAIL_RE, normalisePhone, type FieldErrors } from "@/lib/validation";
import { clientIp, humanCheck, looksLikeBot, rateLimited } from "@/lib/spam";
import { stripe } from "@/lib/stripe";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  if (looksLikeBot(body)) return NextResponse.json({ ok: false, error: "Please try again." }, { status: 400 });
  if (await rateLimited(clientIp(req), 12)) {
    return NextResponse.json({ ok: false, error: "Too many attempts. Please try again a little later." }, { status: 429 });
  }
  if (!(await humanCheck(body["cf-turnstile-response"], clientIp(req)))) {
    return NextResponse.json({ ok: false, error: "Please complete the security check and try again." }, { status: 400 });
  }

  const plan = await getPlan(clean(body.plan_id, 60));
  if (!plan || plan.deletedAt || !isBookable(plan)) {
    return NextResponse.json({ ok: false, error: "Please choose a service to book.", errors: { plan_id: "Choose a service." } }, { status: 422 });
  }

  const errors: FieldErrors = {};
  const full_name = clean(body.full_name, 120);
  const email = clean(body.email, 160).toLowerCase();
  const phone = normalisePhone(clean(body.phone, 30)) ?? "";
  const country = clean(body.country, 60);
  const relationship = clean(body.relationship, 60);
  const person_name = clean(body.person_name, 120);
  const address_line = clean(body.address_line, 160);
  const town = clean(body.town, 80);
  const county = clean(body.county, 60);
  const postcode = fullPostcode(clean(body.postcode, 12)) ?? "";
  const start_date = clean(body.start_date, 20);
  const notes = cleanMultiline(body.notes, 1500);

  if (full_name.length < 2) errors.full_name = "Please enter your full name.";
  if (!EMAIL_RE.test(email)) errors.email = "Please enter a valid email address.";
  if (!phone) errors.phone = clean(body.phone, 30) ? "That phone number isn’t valid. Check the number of digits." : "Please enter a phone number.";
  const content = await getContent();
  if (!content.forms.options.relationships.some((r) => r.value === relationship)) errors.relationship = "Please tell us who the visits are for.";
  if (relationship !== "myself" && person_name.length < 2) errors.person_name = "Please enter the name of the person receiving visits.";
  if (address_line.length < 3) errors.address_line = "Please enter the visit address.";
  if (town.length < 2) errors.town = "Please enter the town.";
  const cov = checkVisitPostcode(postcode, content.settings.coverage.areas);
  if (cov.status === "invalid") errors.postcode = "Please enter a full UK postcode.";
  else if (cov.status === "not-covered") errors.postcode = `${cov.district} is outside our launch areas. Please register your interest instead.`;
  if (start_date) {
    const d = new Date(start_date);
    const min = new Date();
    min.setHours(0, 0, 0, 0);
    if (Number.isNaN(d.getTime()) || d < min) errors.start_date = "Please choose a date from today onwards.";
  }
  if (body.terms !== true) errors.terms = "Please accept the terms and billing details.";
  if (body.consent !== true) errors.consent = "Please confirm the person receiving visits has agreed to them.";

  if (Object.keys(errors).length) {
    return NextResponse.json({ ok: false, error: "Please check the highlighted fields.", errors }, { status: 422 });
  }

  try {
    const founding = !!plan.introPence && (await countFoundingCustomers()) < FOUNDING_CUSTOMER_LIMIT;
    const record = {
      type: "booking" as const,
      full_name,
      email,
      phone,
      country: country || null,
      service_area: cov.status === "covered" ? `${postcode} (${cov.area})` : postcode,
      service: plan.kind === "one-off" ? "one-off-visit" : plan.kind === "international" ? "international-plan" : "regular-visits",
      relationship,
      plan_id: plan.id,
      message: notes || null,
      marketing_opt_in: body.marketing === true,
      payload: { person_name: person_name || full_name, address_line, town, ...(county ? { county } : {}), postcode, start_date, founding },
    };
    const enquiry = await insertEnquiry(record);
    after(() => Promise.all([sendSubmissionEmails({ ...record, ref: enquiry.ref }), pushToCrm(record)]));
    const link = await createPaymentLink({
      enquiry_id: enquiry.id,
      plan_id: plan.id,
      customer_email: email,
      customer_name: full_name,
      founding_offer: founding,
    });

    if (stripe()) {
      const url = await createCheckoutSession(link, plan, isLang(body._lang) ? body._lang : undefined);
      return NextResponse.json({ ok: true, ref: enquiry.ref, redirect: url });
    }
    // No Stripe key yet: go to the AngelCheck checkout page, which explains this
    // and offers a test payment on localhost.
    return NextResponse.json({ ok: true, ref: enquiry.ref, redirect: `/checkout/${link.token}` });
  } catch (e) {
    console.error("[book]", e);
    return NextResponse.json({ ok: false, error: "We couldn’t start your checkout. Please try again or email hello@angelcheck.org." }, { status: 500 });
  }
}
