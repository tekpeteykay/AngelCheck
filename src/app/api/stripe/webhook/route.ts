import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { updatePaymentLink } from "@/lib/db";
import { stripe } from "@/lib/stripe";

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

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      const token = session.metadata?.token || session.client_reference_id;
      if (token && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
        await updatePaymentLink(token, {
          status: "paid",
          paid_at: new Date().toISOString(),
          stripe_customer_id: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
          stripe_subscription_id: typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null,
        });
      }
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      if (sub.metadata?.token) await updatePaymentLink(sub.metadata.token, { status: "cancelled" });
      break;
    }
  }
  return NextResponse.json({ received: true });
}
