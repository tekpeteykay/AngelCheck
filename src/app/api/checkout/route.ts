import { NextResponse } from "next/server";
import { getPaymentLink, getPlan } from "@/lib/db";
import { createCheckoutSession } from "@/lib/checkout";
import { isLang, localePath } from "@/lib/i18n/config";
import { clientIp, rateLimited } from "@/lib/spam";
import { siteUrl, stripe } from "@/lib/stripe";

export async function POST(req: Request) {
  const form = await req.formData();
  const token = String(form.get("token") || "");
  const lang = form.get("lang");
  const page = localePath(`/checkout/${encodeURIComponent(token)}`, isLang(lang) ? lang : "en");
  const back = (q: string) => NextResponse.redirect(`${siteUrl()}${page}?${q}`, 303);

  if (form.get("terms") !== "on") return back("error=terms");
  const link = await getPaymentLink(token);
  if (!link) return NextResponse.redirect(`${siteUrl()}/`, 303);
  if (link.status !== "pending") return back("error=used");
  const plan = await getPlan(link.plan_id);
  if (!plan || !plan.active || plan.deletedAt) return back("error=plan");
  if (!stripe()) return back("error=stripe");
  // Stops someone opening payment page after payment page, for example to test stolen cards.
  if (await rateLimited(clientIp(req), 15, 10 * 60 * 1000, "checkout")) return back("error=busy");

  try {
    return NextResponse.redirect(await createCheckoutSession(link, plan, isLang(lang) ? lang : undefined), 303);
  } catch (e) {
    console.error("[checkout]", e);
    return back("error=stripe-failed");
  }
}
