import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PlanCards } from "@/components/PlanCards";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, SectionHeading, Tag } from "@/components/ui";
import { countFoundingCustomers, getPlans } from "@/lib/db";
import { BILLING_PERIODS_PER_YEAR, FOUNDING_CUSTOMER_LIMIT, gbp } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Plans & Pricing",
  description: "Flexible AngelCheck plans billed every four weeks, one-off wellbeing visits and welfare checks. Founding customer offer for our first 50 customers.",
};

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const [plans, founded] = await Promise.all([getPlans(), countFoundingCustomers()]);
  const remaining = Math.max(0, FOUNDING_CUSTOMER_LIMIT - founded);
  const subs = plans.filter((p) => p.kind === "subscription" && p.active);
  const intl = plans.filter((p) => p.kind === "international" && p.active);
  const oneOff = plans.filter((p) => p.kind === "one-off" && p.active);

  return (
    <>
      <PageHero tag="Plans & pricing" title="Peace of mind. Without unnecessary complexity." lead="Whether you need occasional support or regular visits, AngelCheck offers flexible plans designed around your circumstances.">
        <CtaButton href="/book">Book a Service</CtaButton>
        <CtaButton href="/arrange-a-visit" variant="ghost">Request a Visit</CtaButton>
      </PageHero>

      <section className="py-16">
        <Container>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { i: "calendarHeart", t: "Billed every four weeks", d: `${BILLING_PERIODS_PER_YEAR} billing periods per year, not 12 calendar months. Annual equivalents are shown on every plan.` },
              { i: "shieldLeaf", t: "Suitability before payment", d: "We confirm suitability, availability and acceptance before sending a secure Stripe payment link." },
              { i: "card", t: "No mandatory app fee", d: "Normal selective visit reports are included. Additional costs are always quoted in advance." },
            ].map((f) => (
              <div key={f.t} className="flex gap-4 rounded-[1.4rem] bg-white p-6">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name={f.i as "card"} /></span>
                <div>
                  <p className="font-semibold text-navy-900">{f.t}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-navy-900/65">{f.d}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="plans" className="scroll-mt-24 px-2 sm:px-3">
        <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div id="founding" className="scroll-mt-28">
              <SectionHeading tone="dark" tag="Founding customer offer" title="Exceptional support. Special introductory prices." lead={`Become one of AngelCheck’s first ${FOUNDING_CUSTOMER_LIMIT} customers and enjoy introductory rates for your first three months, subject to availability and promotional terms.`} />
            </div>
            <div className="mt-12">
              <PlanCards plans={subs} foundingRemaining={remaining} />
            </div>
          </Container>
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeading tag="International subscription plans" title="Across borders. Across time zones." lead="International plans open to pre-registration after our initial pilot. Register your interest now — we’ll confirm availability before any payment." />
          </Reveal>
          <div className="mt-12">
            <PlanCards plans={intl} foundingRemaining={remaining} dark={false} allowToggle />
          </div>
        </Container>
      </section>

      <section className="px-2 sm:px-3">
        <div className="rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <Reveal>
                <Tag tone="lime">Individual and one-off services</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">One visit at a time.</h2>
                <p className="mt-5 text-[16px] leading-relaxed text-navy-900/75">Short visits require efficient local routing. Priority visits are subject to screening and availability, not emergencies.</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <CtaButton href="/book?plan=visit-60" variant="navy">Book a Visit</CtaButton>
                  <CtaButton href="/welfare-checks#request" variant="white">Request a Welfare Check</CtaButton>
                </div>
              </Reveal>
              <Reveal delay={100}>
                <div className="overflow-hidden rounded-[1.5rem] bg-white">
                  <table className="w-full text-left text-[15px]">
                    <caption className="sr-only">Individual and one-off service prices</caption>
                    <thead className="bg-navy-900 text-white">
                      <tr>
                        <th scope="col" className="px-5 py-4 font-semibold">Visit or service</th>
                        <th scope="col" className="px-5 py-4 text-right font-semibold">Introductory</th>
                        <th scope="col" className="px-5 py-4 text-right font-semibold">Standard</th>
                        <th scope="col" className="px-5 py-4"><span className="sr-only">Book</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-900/8">
                      {oneOff.map((p) => (
                        <tr key={p.id}>
                          <th scope="row" className="px-5 py-4 font-medium text-navy-900">{p.name}</th>
                          <td className="px-5 py-4 text-right font-display font-semibold text-lime-600">{p.introPence ? gbp(p.introPence) : "—"}</td>
                          <td className="px-5 py-4 text-right font-display font-semibold text-navy-900">{gbp(p.standardPence)}</td>
                          <td className="px-5 py-4 text-right">
                            {p.id.startsWith("welfare") ? (
                              <Link href="/welfare-checks#request" className="whitespace-nowrap rounded-full bg-mist px-4 py-2 text-[13px] font-semibold text-navy-900 hover:bg-mist-200">Request</Link>
                            ) : (
                              <Link href={`/book?plan=${p.id}`} className="whitespace-nowrap rounded-full bg-navy-800 px-4 py-2 text-[13px] font-semibold text-white hover:bg-navy-700">Book</Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
            </div>
          </Container>
        </div>
      </section>

      <section className="py-20">
        <Container>
          <div className="rounded-[1.75rem] bg-white p-8 sm:p-10">
            <h2 className="text-[24px] font-medium text-navy-900">The small print, in plain English</h2>
            <ul className="mt-6 grid gap-4 text-[15px] leading-relaxed text-navy-900/70 md:grid-cols-2">
              <li>All rates are provisional, customer-facing prices including applicable VAT.</li>
              <li>Plans renew every four weeks at the rate shown. Founding offers last for your first three months, after which the standard rate applies automatically.</li>
              <li>Cancellation follows our agreed terms and your statutory consumer cancellation rights.</li>
              <li>Travel charges, unsuccessful-visit and additional-visit costs are always confirmed with you before booking.</li>
              <li>Payment does not automatically confer access to private records. Updates follow agreed permissions.</li>
              <li>
                Read our <Link href="/legal/terms-and-conditions" className="font-semibold text-navy-800 underline">terms</Link> and{" "}
                <Link href="/legal/cancellation-policy" className="font-semibold text-navy-800 underline">cancellation policy</Link>.
              </li>
            </ul>
          </div>
        </Container>
      </section>
    </>
  );
}
