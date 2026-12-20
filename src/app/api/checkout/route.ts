import { NextResponse } from "next/server";
import { getPaymentLink, getPlan } from "@/lib/db";
import { createCheckoutSession } from "@/lib/checkout";
import { siteUrl, stripe } from "@/lib/stripe";

export async function POST(req: Request) {
  const form = await req.formData();
  const token = String(form.get("token") || "");
  const back = (q: string) => NextResponse.redirect(`${siteUrl()}/checkout/${encodeURIComponent(token)}?${q}`, 303);

  if (form.get("terms") !== "on") return back("error=terms");
  const link = await getPaymentLink(token);
  if (!link) return NextResponse.redirect(`${siteUrl()}/`, 303);
  if (link.status !== "pending") return back("error=used");
  const plan = await getPlan(link.plan_id);
  if (!plan || !plan.active || plan.deletedAt) return back("error=plan");
  if (!stripe()) return back("error=stripe");

  try {
    return NextResponse.redirect(await createCheckoutSession(link, plan), 303);
  } catch (e) {
    console.error("[checkout]", e);
    return back("error=stripe-failed");
  }
}
