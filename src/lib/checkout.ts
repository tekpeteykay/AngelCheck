import "server-only";
import type Stripe from "stripe";
import { claimFoundingPlace, updatePaymentLink, type PaymentLink } from "./db";
import { language, localePath, type Lang } from "./i18n/config";
import { FOUNDING_CUSTOMER_LIMIT, FOUNDING_OFFER_MONTHS, type Plan } from "./pricing";
import { siteUrl, stripe } from "./stripe";

/**
 * Holds a founding place for this customer while they pay. Places are claimed one at a time in the
 * database, so the last place can't be sold twice. Unpaid holds lapse when the Stripe page expires.
 */
export async function foundingApplies(link: PaymentLink, plan: Plan) {
  if (!link.founding_offer || !plan.introPence) return false;
  return claimFoundingPlace(link.token, FOUNDING_CUSTOMER_LIMIT);
}

/**
 * Creates a hosted Stripe Checkout session for a payment link. Returns the Stripe URL.
 * `back` sends the customer to the app afterwards instead of the website.
 */
export async function createCheckoutSession(link: PaymentLink, plan: Plan, lang: Lang = "en", back?: { success: string; cancel: string }): Promise<string> {
  const s = stripe();
  if (!s) throw new Error("STRIPE_NOT_CONFIGURED");
  const founding = await foundingApplies(link, plan);

  const base: Stripe.Checkout.SessionCreateParams = {
    customer_email: link.customer_email,
    client_reference_id: link.token,
    metadata: { token: link.token, plan_id: plan.id, founding: String(founding) },
    success_url: back ? `${siteUrl()}${back.success}` : `${siteUrl()}${localePath("/checkout/success", lang)}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: back ? `${siteUrl()}${back.cancel}` : `${siteUrl()}${localePath(`/checkout/${encodeURIComponent(link.token)}`, lang)}?cancelled=1`,
    locale: language(lang).stripe,
    billing_address_collection: "required",
    // Short expiry so an unpaid founding place is released quickly (30 minutes is Stripe's minimum).
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60 + 30,
  };

  let session: Stripe.Checkout.Session;
  if (plan.kind === "one-off") {
    session = await s.checkout.sessions.create({
      ...base,
      mode: "payment",
      customer_creation: "always",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "gbp",
            unit_amount: founding ? plan.introPence! : plan.standardPence,
            product_data: { name: `AngelCheck — ${plan.name}`, description: plan.summary },
          },
        },
      ],
      payment_intent_data: { metadata: { token: link.token, plan_id: plan.id } },
    });
  } else {
    const discounts: Stripe.Checkout.SessionCreateParams.Discount[] = [];
    if (founding) {
      const coupon = await s.coupons.create({
        name: "Founding customer offer",
        amount_off: plan.standardPence - plan.introPence!,
        currency: "gbp",
        duration: "repeating",
        duration_in_months: FOUNDING_OFFER_MONTHS,
        max_redemptions: 1,
        metadata: { token: link.token },
      });
      discounts.push({ coupon: coupon.id });
    }
    session = await s.checkout.sessions.create({
      ...base,
      mode: "subscription",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "gbp",
            unit_amount: plan.standardPence,
            recurring: { interval: "week", interval_count: 4 },
            product_data: { name: `AngelCheck ${plan.name}`, description: plan.allowance },
          },
        },
      ],
      discounts: discounts.length ? discounts : undefined,
      subscription_data: { metadata: { token: link.token, plan_id: plan.id } },
    });
  }
  await updatePaymentLink(link.token, { stripe_session_id: session.id });
  return session.url!;
}

/** Test payments without Stripe keys are allowed only outside production. */
export function simulationAllowed() {
  return !stripe() && (process.env.NODE_ENV !== "production" || /localhost|127\.0\.0\.1/.test(siteUrl()));
}

export function isBookable(plan: Plan) {
  return plan.active && !plan.id.startsWith("welfare");
}
