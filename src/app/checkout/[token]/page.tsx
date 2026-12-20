import { getContent } from "@/lib/cms";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { Icon } from "@/components/Icon";
import { Container } from "@/components/ui";
import { countFoundingCustomers, getPaymentLink, getPlan } from "@/lib/db";
import { BILLING_PERIODS_PER_YEAR, FOUNDING_CUSTOMER_LIMIT, FOUNDING_OFFER_MONTHS, gbp } from "@/lib/pricing";
import { stripe } from "@/lib/stripe";
import { simulationAllowed } from "@/lib/checkout";

export const metadata: Metadata = { title: "Secure checkout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const errors: Record<string, string> = {
  terms: "Please confirm you have read the terms and billing details.",
  used: "This payment link has already been used.",
  plan: "This plan is no longer available. Please contact us.",
  stripe: "Online payments switch on when the Stripe key is added. Until then you can use the test payment button below on localhost.",
  "stripe-failed": "We couldn’t start the secure checkout. Please try again or contact us.",
};

export default async function CheckoutPage({ params, searchParams }: PageProps<"/checkout/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const link = await getPaymentLink(token);
  if (!link) notFound();
  const plan = await getPlan(link.plan_id);
  if (!plan) notFound();

  // Shown as a preview; the place itself is claimed when the customer continues to Stripe.
  const founding = link.founding_offer && !!plan.introPence && (await countFoundingCustomers()) < FOUNDING_CUSTOMER_LIMIT;
  const first = founding ? plan.introPence! : plan.standardPence;
  const recurring = plan.kind !== "one-off";
  const err = typeof sp.error === "string" ? errors[sp.error] : null;
  const testMode = (process.env.STRIPE_SECRET_KEY || "").startsWith("sk_test");

  const t = (await getContent()).checkout.page;
  return (
    <>
      <PageHero tag={t.tag} title={link.status !== "pending" ? t.paidTitle : t.title} lead={`Prepared for ${link.customer_name || link.customer_email} after confirming suitability and availability.`} />
      <section className="py-16">
        <Container className="max-w-3xl">
          {link.status !== "pending" ? (
            <div className="rounded-[1.75rem] bg-white p-8 text-center">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="heartCheck" size={26} /></span>
              <p className="mt-5 text-navy-900/75">This payment has already been received. Thank you.</p>
              {link.stripe_customer_id ? (
                <a href={`/billing/${link.token}`} className="mt-6 inline-block rounded-full bg-navy-800 px-6 py-3 font-semibold text-white hover:bg-navy-700">
                  Manage billing
                </a>
              ) : null}
              <Link href="/" className="mt-6 inline-block font-semibold text-navy-800 underline">Back to home</Link>
            </div>
          ) : (
            <form action="/api/checkout" method="post" className="space-y-4">
              <input type="hidden" name="token" value={token} />
              {sp.cancelled ? <p className="rounded-2xl bg-white px-5 py-4 text-[14.5px] text-navy-900">{t.cancelled}</p> : null}
              {err ? <p role="alert" className="rounded-2xl bg-[#d2373c]/10 px-5 py-4 text-[14.5px] font-medium text-[#a3242a]">{err}</p> : null}
              <div className="overflow-hidden rounded-[1.75rem] bg-white">
                <div className="flex items-center justify-between gap-4 bg-navy-900 p-6 text-white sm:p-8">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">{recurring ? "Four-weekly plan" : "One-off service"}</p>
                    <h2 className="mt-2 text-[28px] font-medium">{plan.name}</h2>
                    <p className="text-white/65">{plan.allowance}</p>
                  </div>
                  <p className="text-right font-display text-[36px] font-semibold text-lime-400">
                    {gbp(first)}
                    {recurring ? <span className="block text-[13px] font-normal text-white/60">first {founding ? `${FOUNDING_OFFER_MONTHS} months, ` : ""}per 4 weeks</span> : null}
                  </p>
                </div>
                <dl className="divide-y divide-navy-900/8 px-6 sm:px-8">
                  {recurring ? (
                    <>
                      <Row k="Billing" v={`Every four weeks (${BILLING_PERIODS_PER_YEAR} billing periods a year, not 12 calendar months)`} />
                      {founding ? <Row k="Founding offer" v={`${gbp(plan.introPence!)} per 4 weeks for your first ${FOUNDING_OFFER_MONTHS} months`} /> : null}
                      <Row k="Renewal rate" v={`${gbp(plan.standardPence)} per 4 weeks${founding ? ` from month ${FOUNDING_OFFER_MONTHS + 1}` : ""}`} />
                      <Row k="Annual equivalent" v={`${gbp(plan.standardPence * BILLING_PERIODS_PER_YEAR)} at the standard rate`} />
                    </>
                  ) : (
                    <Row k="Price" v={`${gbp(first)} including applicable VAT`} />
                  )}
                  <Row k="VAT" v="Prices include applicable VAT" />
                  <Row k="Cancellation" v="According to agreed terms and your statutory consumer rights" />
                  <Row k="Payment" v="Processed securely by Stripe. AngelCheck never sees your full card details." />
                </dl>
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-5">
                <input type="checkbox" name="terms" className="mt-1 h-5 w-5 accent-[#0c1f5b]" />
                <span className="text-[14.5px] text-navy-900/80">
                  I have read the <Link href="/legal/terms-and-conditions" target="_blank" className="font-semibold underline">terms</Link>,{" "}
                  <Link href="/legal/cancellation-policy" target="_blank" className="font-semibold underline">cancellation policy</Link> and the billing details above{recurring ? ", including the renewal rate" : ""}.
                </span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button type="submit" className="group inline-flex items-center gap-1">
                  <span className="inline-flex h-12 items-center rounded-full bg-lime-500 px-7 text-[15px] font-semibold text-navy-900">{t.button}</span>
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-lime-500 text-navy-900 transition group-hover:rotate-45"><Icon name="card" size={20} /></span>
                </button>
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
