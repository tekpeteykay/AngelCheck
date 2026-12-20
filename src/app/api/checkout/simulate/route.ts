import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getPaymentLink, updatePaymentLink } from "@/lib/db";
import { foundingApplies, simulationAllowed } from "@/lib/checkout";
import { getPlan } from "@/lib/db";
import { siteUrl } from "@/lib/stripe";

// Local testing only: marks a payment link as paid when no Stripe key is set.
export async function POST(req: Request) {
  const form = await req.formData();
  const token = String(form.get("token") || "");
  if (!simulationAllowed()) return NextResponse.json({ error: "Not available" }, { status: 404 });
  if (form.get("terms") !== "on") return NextResponse.redirect(`${siteUrl()}/checkout/${encodeURIComponent(token)}?error=terms`, 303);
  const link = await getPaymentLink(token);
  if (!link || link.status !== "pending") return NextResponse.redirect(`${siteUrl()}/`, 303);
  const plan = await getPlan(link.plan_id);
  if (plan) await foundingApplies(link, plan);
  await updatePaymentLink(token, { status: "paid", paid_at: new Date().toISOString(), stripe_session_id: "simulated" });
  revalidateTag("plans", { expire: 0 });
  return NextResponse.redirect(`${siteUrl()}/checkout/success?demo=${encodeURIComponent(token)}`, 303);
}
