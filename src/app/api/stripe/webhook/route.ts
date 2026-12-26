import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import type Stripe from "stripe";
import { langOf, tFor } from "@/lib/app/language";
import { users } from "@/lib/app/store";
import { fillPaid } from "@/lib/app/visits";
import { findPaymentLink, firstTimeStripeEvent, getEnquiry, getPaymentLink, getPlan, ignoreMissingApp, logActivity, updatePaymentLink, type PaymentLink } from "@/lib/db";
import { sendPaymentAlert, sendPaymentConfirmation, sendPaymentFailed, sourceOf } from "@/lib/email";
import { gbp } from "@/lib/pricing";
import { siteUrl, stripe } from "@/lib/stripe";

/*
 * Stripe webhook. In the Stripe dashboard (Developers › Webhooks) send these events to
 * https://<your domain>/api/stripe/webhook :
 *   checkout.session.completed, checkout.session.async_payment_succeeded,
 *   checkout.session.async_payment_failed, checkout.session.expired,
 *   invoice.paid, invoice.payment_failed,
 *   customer.subscription.updated, customer.subscription.deleted, charge.refunded
 */

const id = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);
const billingUrl = (l: PaymentLink) => `${siteUrl()}/billing/${l.token}`;

async function planName(l: PaymentLink) {
  return (await getPlan(l.plan_id))?.name ?? l.plan_id;
}

/** Someone who uses the app hears about their payment in the app's language, everyone else in English. */
async function wordsFor(l: PaymentLink) {
  const user = await users.first({ eq: { email: l.customer_email.toLowerCase() } }).catch(() => null);
  return tFor(user ? langOf(user) : "en");
}

async function note(l: PaymentLink, event: string, patch: Partial<PaymentLink> = {}) {
  await updatePaymentLink(l.token, { ...patch, last_event: event, last_event_at: new Date().toISOString() });
  if (patch.status) revalidateTag("plans", { expire: 0 }); // founding places left may have changed
  await logActivity("Stripe", event, l.enquiry_id ?? l.token, { token: l.token, ...patch });
}

async function alert(l: PaymentLink, event: string, extra: [string, string | null | undefined][] = []) {
  const request = l.enquiry_id ? await getEnquiry(l.enquiry_id).catch(() => null) : null;
  await sendPaymentAlert(event, [["Customer", l.customer_name || l.customer_email], ["Email", l.customer_email], ["Plan", await planName(l)], ...extra], request && sourceOf(request.payload));
}

/** Puts the visits booked in the app in the diary. If this fails, the nightly job tries again. */
async function diary(l: PaymentLink) {
  try {
    await fillPaid(l.token);
  } catch (e) {
    try {
      ignoreMissingApp(e);
    } catch {
      console.error("[webhook] app diary", e);
    }
  }
}

export async function POST(req: Request) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) return NextResponse.json({ error: "Stripe webhook not configured" }, { status: 501 });

  const sig = req.headers.get("stripe-signature") || "";
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = s.webhooks.constructEvent(raw, sig, secret);
  } catch (e) {
    console.error("[webhook] bad signature", e);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    if (!(await firstTimeStripeEvent(event.id, event.type))) return NextResponse.json({ received: true, duplicate: true });
    await handle(s, event);
  } catch (e) {
    // A 500 makes Stripe retry later, so a brief database hiccup doesn't lose the event.
    console.error("[webhook]", event.type, e);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}

async function handle(s: Stripe, event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      const token = session.metadata?.token || session.client_reference_id;
      const link = token ? await getPaymentLink(token) : null;
      if (!link) return;
      if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
        await note(link, "Waiting for bank payment");
        return;
      }
      // The thank-you page may already have marked it paid; the emails go out once, from here.
      const wasPaid = link.last_event === "Payment received";
      const patch: Partial<PaymentLink> = {
        status: "paid",
        paid_at: link.paid_at ?? new Date().toISOString(),
        stripe_customer_id: id(session.customer) ?? link.stripe_customer_id,
        stripe_subscription_id: id(session.subscription) ?? link.stripe_subscription_id,
        founding_reserved_until: null,
      };
      await note(link, "Payment received", patch);
      await diary(link);
      if (!wasPaid) {
        const updated = { ...link, ...patch };
        const plan = await planName(link);
        await sendPaymentConfirmation(link.customer_email, link.customer_name || "", plan, patch.stripe_customer_id ? billingUrl(updated) : null, await wordsFor(link));
        await alert(link, "Payment received", [["Amount", session.amount_total != null ? gbp(session.amount_total) : null], ["Founding offer", link.founding_offer ? "Yes" : "No"]]);
      }
      return;
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object;
      const link = await getPaymentLink(session.metadata?.token || session.client_reference_id || "");
      if (!link) return;
      await note(link, "Bank payment failed", { founding_reserved_until: null });
      await alert(link, "Bank payment failed");
      return;
    }
    case "checkout.session.expired": {
      // The customer left the Stripe page without paying. Their link still works; any held founding place is released.
      const session = event.data.object;
      const link = await getPaymentLink(session.metadata?.token || session.client_reference_id || "");
      if (!link || link.status !== "pending") return;
      if (link.stripe_session_id !== session.id) return; // they went back and opened a newer payment page, so they haven't given up
      await note(link, "Checkout abandoned", { founding_reserved_until: null });
      await alert(link, "Checkout abandoned", [["What to do", "The customer started paying but didn’t finish. You may want to follow up. Their payment link still works."]]);
      return;
    }
    case "invoice.payment_failed": {
      const inv = event.data.object;
      const link = await linkForInvoice(inv);
      if (!link) return;
      await note(link, "Renewal payment failed", { status: "past_due" });
      await sendPaymentFailed(link.customer_email, link.customer_name || "", await planName(link), billingUrl(link), await wordsFor(link));
      await alert(link, "Renewal payment failed", [["Amount due", gbp(inv.amount_due)], ["What happens", "Stripe retries automatically and the customer has been emailed a link to update their card."]]);
      return;
    }
    case "invoice.paid": {
      const link = await linkForInvoice(event.data.object);
      if (link && link.status === "past_due") {
        await note(link, "Payment recovered", { status: "paid" });
        await diary(link);
        await alert(link, "Payment recovered");
      }
      return;
    }
    case "customer.subscription.updated": {
      const sub = event.data.object;
      const link = (sub.metadata?.token && (await getPaymentLink(sub.metadata.token))) || (await findPaymentLink({ subscription: sub.id, customer: id(sub.customer) }));
      if (!link) return;
      const status: PaymentLink["status"] | null =
        sub.status === "past_due" || sub.status === "unpaid" ? "past_due" : sub.status === "active" || sub.status === "trialing" ? "paid" : sub.status === "canceled" ? "cancelled" : null;
      if (sub.cancel_at_period_end && link.last_event !== "Cancellation requested") {
        await note(link, "Cancellation requested");
        await alert(link, "Cancellation requested", [["Ends on", sub.cancel_at ? new Date(sub.cancel_at * 1000).toLocaleDateString("en-GB") : null]]);
      }
      if (status && status !== link.status && link.status !== "refunded") await note(link, `Subscription ${sub.status}`, { status });
      return;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const link = (sub.metadata?.token && (await getPaymentLink(sub.metadata.token))) || (await findPaymentLink({ subscription: sub.id, customer: id(sub.customer) }));
      if (!link) return;
      await note(link, "Plan cancelled", { status: "cancelled" });
      await alert(link, "Plan cancelled");
      return;
    }
    case "charge.refunded": {
      const charge = event.data.object;
      let link: PaymentLink | null = null;
      const pi = id(charge.payment_intent);
      if (pi) {
        const intent = await s.paymentIntents.retrieve(pi);
        if (intent.metadata?.token) link = await getPaymentLink(intent.metadata.token);
      }
      link ??= await findPaymentLink({ customer: id(charge.customer) });
      if (!link) return;
      const full = charge.amount_refunded >= charge.amount;
      await note(link, full ? "Refunded in full" : "Part refunded", { refunded_pence: charge.amount_refunded, ...(full && link.status !== "cancelled" && !link.stripe_subscription_id ? { status: "refunded" as const } : {}) });
      await alert(link, full ? "Refunded in full" : "Part refunded", [["Refunded", gbp(charge.amount_refunded)]]);
      return;
    }
  }
}

async function linkForInvoice(inv: Stripe.Invoice) {
  const details = inv.parent?.subscription_details;
  const token = details?.metadata?.token;
  if (token) {
    const l = await getPaymentLink(token);
    if (l) return l;
  }
  return findPaymentLink({ subscription: id(details?.subscription), customer: id(inv.customer) });
}
