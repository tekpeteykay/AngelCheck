import { NextResponse, after } from "next/server";
import { findPersonData } from "@/lib/db";
import { sendBillingLinks } from "@/lib/email";
import { getPlans } from "@/lib/db";
import { isLang, localePath } from "@/lib/i18n/config";
import { clientIp, humanCheck, looksLikeBot, rateLimited } from "@/lib/spam";
import { EMAIL_RE, clean } from "@/lib/validation";
import { siteUrl } from "@/lib/stripe";

// Emails a customer the billing pages for their paid plans. The answer is the same whether or not
// the email is known, so nobody can use this to find out who is a customer.
export async function POST(req: Request) {
  const form = await req.formData();
  const lang = form.get("lang");
  const page = localePath("/billing", isLang(lang) ? lang : "en");
  const back = (q: string) => NextResponse.redirect(`${siteUrl()}${page}?${q}`, 303);
  const body = Object.fromEntries(form.entries());
  if (looksLikeBot(body)) return back("sent=1");
  if (await rateLimited(clientIp(req), 5, 60 * 60_000, "billing")) return back("error=busy");
  if (!(await humanCheck(body["cf-turnstile-response"], clientIp(req)))) return back("error=check");
  const email = clean(body.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) return back("error=email");
  after(async () => {
    if (await rateLimited(email, 3, 60 * 60_000, "billing-to")) return;
    const { payments } = await findPersonData(email);
    const live = payments.filter((p) => p.stripe_customer_id && p.status !== "pending");
    if (!live.length) return;
    const plans = await getPlans();
    await sendBillingLinks(
      email,
      live.map((p) => ({ plan: plans.find((x) => x.id === p.plan_id)?.name ?? p.plan_id, url: `${siteUrl()}/billing/${p.token}` })),
    );
  });
  return back("sent=1");
}
