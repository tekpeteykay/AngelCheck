import { NextResponse } from "next/server";
import { getPaymentLink } from "@/lib/db";
import { siteUrl, stripe } from "@/lib/stripe";

// Opens Stripe's customer billing page (update card, invoices, cancel) for one paid plan.
// The token is the long random code from the customer's own payment link, so only they have it.
export async function GET(_req: Request, ctx: RouteContext<"/billing/[token]">) {
  const { token } = await ctx.params;
  const s = stripe();
  const link = await getPaymentLink(token);
  if (!s || !link?.stripe_customer_id) return NextResponse.redirect(`${siteUrl()}/billing?missing=1`, 303);
  try {
    const portal = await s.billingPortal.sessions.create({ customer: link.stripe_customer_id, return_url: `${siteUrl()}/` });
    return NextResponse.redirect(portal.url, 303);
  } catch (e) {
    console.error("[billing] portal failed", e);
    return NextResponse.redirect(`${siteUrl()}/billing?missing=1`, 303);
  }
}
