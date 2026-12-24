import { getContent, sitePlan, getLang, getT } from "@/lib/i18n/site";
import { LiquidButton } from "@/components/LiquidButton";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { Container } from "@/components/ui";
import { countFoundingCustomers, getPaymentLink } from "@/lib/db";
import { BILLING_PERIODS_PER_YEAR, FOUNDING_CUSTOMER_LIMIT, FOUNDING_OFFER_MONTHS, gbp } from "@/lib/pricing";
import { stripe } from "@/lib/stripe";
import { simulationAllowed } from "@/lib/checkout";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Secure checkout"), robots: { index: false, follow: false } };
}
export const dynamic = "force-dynamic";

const errors: Record<string, string> = {
  busy: "Too many attempts. Please wait ten minutes and try again.",
  terms: "Please confirm you have read the terms and billing details.",
  used: "This payment link has already been used.",
  plan: "This plan is no longer available. Please contact us.",
  stripe: "Online payments switch on when the Stripe key is added. Until then you can use the test payment button below on localhost.",
  "stripe-failed": "We couldn’t start the secure checkout. Please try again or contact us.",
};

export default async function CheckoutPage({ params, searchParams }: PageProps<"/[lang]/checkout/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const link = await getPaymentLink(token);
  if (!link) notFound();
  const plan = await sitePlan(link.plan_id);
  if (!plan) notFound();

  // Shown as a preview; the place itself is claimed when the customer continues to Stripe.
  const founding = link.founding_offer && !!plan.introPence && (await countFoundingCustomers()) < FOUNDING_CUSTOMER_LIMIT;
  const first = founding ? plan.introPence! : plan.standardPence;
  const recurring = plan.kind !== "one-off";
  const err = typeof sp.error === "string" ? errors[sp.error] : null;
  const testMode = (process.env.STRIPE_SECRET_KEY || "").startsWith("sk_test");

  const tr = await getT();
  const t = (await getContent()).checkout.page;
  return (
    <>
      <PageHero tag={t.tag} title={link.status !== "pending" ? t.paidTitle : t.title} lead={tr("Prepared for {name} after confirming suitability and availability.", { name: link.customer_name || link.customer_email })} />
      <section className="py-16">
        <Container className="max-w-3xl">
          {link.status !== "pending" ? (
            <div className="rounded-[1.75rem] bg-white p-8 text-center">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="heartCheck" size={26} /></span>
              <p className="mt-5 text-navy-900/75">{tr("This payment has already been received. Thank you.")}</p>
              {link.stripe_customer_id ? (
                <a href={`/billing/${link.token}`} className="mt-6 inline-block rounded-full bg-navy-800 px-6 py-3 font-semibold text-white hover:bg-navy-700">
                  {tr("Manage billing")}
                </a>
              ) : null}
              <Link href="/" className="mt-6 inline-block font-semibold text-navy-800 underline">{tr("Back to Home")}</Link>
            </div>
          ) : (
            <form action="/api/checkout" method="post" className="space-y-4">
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="lang" value={await getLang()} />
              {sp.cancelled ? <p className="rounded-2xl bg-white px-5 py-4 text-[14.5px] text-navy-900">{t.cancelled}</p> : null}
              {err ? <p role="alert" className="rounded-2xl bg-[#d2373c]/10 px-5 py-4 text-[14.5px] font-medium text-[#a3242a]">{tr(err)}</p> : null}
              <div className="overflow-hidden rounded-[1.75rem] bg-white">
                <div className="flex items-center justify-between gap-4 bg-navy-900 p-6 text-white sm:p-8">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">{recurring ? tr("Four-weekly plan") : tr("One-off service")}</p>
                    <h2 className="mt-2 text-[28px] font-medium">{plan.name}</h2>
                    <p className="text-white/65">{plan.allowance}</p>
                  </div>
                  <p className="text-end font-display text-[36px] font-semibold text-lime-400">
                    {gbp(first)}
                    {recurring ? <span className="block text-[13px] font-normal text-white/60">{founding ? tr("first {months} months, per 4 weeks", { months: FOUNDING_OFFER_MONTHS }) : tr("/ 4 weeks")}</span> : null}
                  </p>
                </div>
                <dl className="divide-y divide-navy-900/8 px-6 sm:px-8">
                  {recurring ? (
                    <>
                      <Row k={tr("Billing")} v={tr("Every four weeks ({periods} billing periods a year, not 12 calendar months)", { periods: BILLING_PERIODS_PER_YEAR })} />
                      {founding ? <Row k={tr("Founding offer")} v={tr("{price} per 4 weeks for your first {months} months", { price: gbp(plan.introPence!), months: FOUNDING_OFFER_MONTHS })} /> : null}
                      <Row k={tr("Renewal rate")} v={founding ? tr("{price} per 4 weeks from month {month}", { price: gbp(plan.standardPence), month: FOUNDING_OFFER_MONTHS + 1 }) : tr("{price} per 4 weeks", { price: gbp(plan.standardPence) })} />
                      <Row k={tr("Annual equivalent")} v={tr("{price} at the standard rate", { price: gbp(plan.standardPence * BILLING_PERIODS_PER_YEAR) })} />
                    </>
                  ) : (
                    <Row k={tr("Price")} v={tr("{price} including VAT", { price: gbp(first) })} />
                  )}
                  <Row k={tr("VAT")} v={tr("Prices include applicable VAT")} />
                  <Row k={tr("Cancellation")} v={tr("According to our terms and your statutory consumer rights")} />
                  <Row k={tr("Payment")} v={tr("Processed securely by Stripe. AngelCheck never sees your full card details.")} />
                </dl>
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-5">
                <input type="checkbox" name="terms" className="mt-1 h-5 w-5 accent-[#0c1f5b]" />
                <span className="text-[14.5px] text-navy-900/80">
                  <Rich
                    newTab
                    text={
                      recurring
                        ? tr("I have read the [terms](/legal/terms-and-conditions), [cancellation policy](/legal/cancellation-policy) and the billing details above, including the renewal rate.")
                        : tr("I have read the [terms](/legal/terms-and-conditions), [cancellation policy](/legal/cancellation-policy) and the billing details above.")
                    }
                    linkClassName="font-semibold underline"
                  />
                </span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <LiquidButton type="submit" size="lg" icon="card">{t.button}</LiquidButton>
                {testMode ? <span className="rounded-full bg-lime-300/60 px-3 py-1.5 text-[12px] font-semibold text-navy-900">Stripe test mode · use card 4242 4242 4242 4242</span> : null}
                {!stripe() && simulationAllowed() ? (
                  <button type="submit" formAction="/api/checkout/simulate" className="rounded-full border-2 border-dashed border-navy-800/30 px-5 py-3 text-[14px] font-semibold text-navy-800 hover:bg-white">
                    Test payment (no Stripe key yet · localhost only)
                  </button>
                ) : null}
              </div>
            </form>
          )}
        </Container>
      </section>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[160px_1fr]">
      <dt className="text-[13px] font-semibold uppercase tracking-[0.1em] text-navy-700/70">{k}</dt>
      <dd className="text-[15px] text-navy-900">{v}</dd>
    </div>
  );
}
