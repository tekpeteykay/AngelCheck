import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { InterestForm } from "@/components/forms/InterestForm";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, Tag } from "@/components/ui";
import { international } from "@/lib/content";
import { getPlans } from "@/lib/db";
import { gbp, BILLING_PERIODS_PER_YEAR } from "@/lib/pricing";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "International Family Reassurance",
  description: "Distance should never mean disconnection. Agreed professional visits and authorised updates for families overseas with loved ones in the UK.",
};

export default async function InternationalPage() {
  const plans = (await getPlans()).filter((p) => p.kind === "international" && p.active);
  return (
    <>
      <PageHero tone="indigo" tag="International families" title={international.headline} lead={international.lead} image="/images/service-international.jpg" imageAlt="A young woman on a video call with family">
        <CtaButton href="#register">Explore International Plans</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-12 lg:grid-cols-2">
            <Reveal>
              <Tag>How AngelCheck can help</Tag>
              <p className="mt-6 text-[17px] leading-relaxed text-navy-900/75">{international.body}</p>
              <div className="mt-8 overflow-hidden rounded-[1.5rem] bg-white">
                {international.groups.map((g, n) => (
                  <div key={g.title} className={`flex items-start gap-4 p-5 ${n ? "border-t border-navy-900/8" : ""}`}>
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="globe" size={19} /></span>
                    <div>
                      <h3 className="font-semibold text-navy-900">{g.title}</h3>
                      <p className="text-[14.5px] text-navy-900/65">{g.copy}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-10">
                <Tag tone="dark">What your subscription can include</Tag>
                <ul className="mt-6 space-y-3">
                  {international.includes.map((i) => (
                    <li key={i} className="flex items-start gap-3 text-[15.5px] text-white/85">
                      <Icon name="tick" size={18} className="mt-0.5 shrink-0 text-lime-400" /> {i}
                    </li>
                  ))}
                </ul>
                <p className="mt-8 font-display text-[22px] text-lime-400">{international.close}</p>
              </div>
              <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-[1.75rem]">
                <Image src="/images/hero-3.jpg" alt="" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="px-2 sm:px-3">
        <div className="rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem]">
          <Container>
            <div className="text-center">
              <Tag tone="lime">International subscription plans</Tag>
              <h2 className="mx-auto mt-6 max-w-2xl text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">Planned after our initial pilot.</h2>
              <p className="mx-auto mt-4 max-w-2xl text-navy-900/75">{international.phase}</p>
            </div>
            <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
              {plans.map((p) => (
                <div key={p.id} className="rounded-[1.5rem] bg-white p-7">
                  <h3 className="text-[24px] font-medium text-navy-900">{p.name}</h3>
                  <p className="mt-1 text-[14px] text-navy-900/60">{p.allowance}</p>
                  <p className="mt-5 font-display text-[40px] font-semibold text-navy-900">
                    {gbp(p.introPence ?? p.standardPence)}
                    <span className="ml-2 text-[14px] font-normal text-navy-900/55">/ 4 weeks</span>
                  </p>
                  <p className="text-[13px] text-navy-900/55">
                    {p.introPence ? `Introductory. Standard ${gbp(p.standardPence)} / 4 weeks. ` : ""}
                    {gbp((p.introPence ?? p.standardPence) * BILLING_PERIODS_PER_YEAR)} a year ({BILLING_PERIODS_PER_YEAR} periods)
                  </p>
                  <p className="mt-4 text-[14.5px] text-navy-900/70">{p.summary}</p>
                </div>
              ))}
            </div>
          </Container>
        </div>
      </section>

      <section id="register" className="scroll-mt-24 py-20 sm:py-28">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <Tag>Register interest</Tag>
              <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[40px]">Stay Connected from Abroad</h2>
              <p className="mt-5 text-navy-900/70">You can enquire from overseas about loved ones in our UK service areas. Adult consent, identity verification, lawful disclosure and safeguarding screening are essential. No ongoing covert monitoring.</p>
              <div className="mt-8 rounded-[1.5rem] bg-navy-900 p-6">
                <p className="mb-4 text-[15px] font-semibold text-white">Just want launch news?</p>
                <InterestForm kind="coverage-interest" area="International plan" cta="Notify Me" />
              </div>
            </div>
            <div className="rounded-[1.75rem] bg-white p-6 sm:p-10">
              <EnquiryForm defaultService="international-plan" />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
