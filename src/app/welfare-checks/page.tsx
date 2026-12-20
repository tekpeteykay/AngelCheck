import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { WelfareForm } from "@/components/forms/WelfareForm";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, EmergencyBanner, Tag } from "@/components/ui";
import { welfare } from "@/lib/content";
import { getPlans } from "@/lib/db";
import { gbp } from "@/lib/pricing";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "One-off Welfare Checks",
  description: "Haven’t heard from someone you love? Request an assessed, non-emergency welfare visit in the West Midlands with AngelCheck.",
};

export default async function WelfarePage() {
  const plans = await getPlans();
  const welfarePlans = plans.filter((p) => p.id.startsWith("welfare") && p.active);
  return (
    <>
      <PageHero tag="One-off welfare checks" title={welfare.headline} lead={welfare.lead} image="/images/card-welfare.jpg" imageAlt="A visitor standing respectfully at a front door">
        <CtaButton href="#request">Request a Welfare Check</CtaButton>
      </PageHero>

      <section className="pt-16">
        <Container>
          <EmergencyBanner />
        </Container>
      </section>

      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-12 lg:grid-cols-2">
            <Reveal>
              <Tag>When might you need us?</Tag>
              <p className="mt-6 text-[17px] leading-relaxed text-navy-900/75">{welfare.body}</p>
              <ul className="mt-8 space-y-3">
                {welfare.when.map((w) => (
                  <li key={w} className="flex items-start gap-3 rounded-[1.1rem] bg-white px-5 py-4 text-[15.5px] text-navy-900">
                    <Icon name="doorbell" size={20} className="mt-0.5 shrink-0 text-lime-600" /> {w}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={100}>
              <div className="rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-10">
                <Tag tone="dark">What happens during a welfare check?</Tag>
                {welfare.during.map((p) => (
                  <p key={p} className="mt-6 text-[16px] leading-relaxed text-white/80">{p}</p>
                ))}
              </div>
              <div className="mt-4 rounded-[1.75rem] bg-lime-500 p-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-900/70">Provisional prices · after screening only</p>
                <ul className="mt-4 divide-y divide-navy-900/10">
                  {welfarePlans.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                      <span className="font-medium text-navy-900">{p.name}</span>
                      <span className="font-display text-[20px] font-semibold text-navy-900">
                        {gbp(p.introPence ?? p.standardPence)}
                        {p.introPence ? <span className="ml-2 text-[12px] font-normal text-navy-900/60">std {gbp(p.standardPence)}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] text-navy-900/70">We never take payment for an unscreened request. Priority visits are subject to screening and availability, not emergencies.</p>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      <section id="request" className="scroll-mt-24 px-2 pb-3 sm:px-3">
        <div className="rounded-[1.6rem] bg-mist-200/70 py-16 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
              <div>
                <Tag>Request a welfare check</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">Tell us about your concern.</h2>
                <p className="mt-5 text-[16px] leading-relaxed text-navy-900/70">Our team will assess the request and verify your identity before arranging any visit or asking for an exact address.</p>
                <div className="relative mt-8 hidden aspect-[4/5] overflow-hidden rounded-[1.5rem] lg:block">
                  <Image src="/images/hero-3.jpg" alt="A family member checking messages from overseas" fill sizes="30vw" className="object-cover" />
                </div>
              </div>
              <div className="rounded-[1.75rem] bg-white/70 p-6 sm:p-10">
                <div className="mb-8"><EmergencyBanner compact /></div>
                <WelfareForm />
              </div>
            </div>
          </Container>
        </div>
      </section>
    </>
  );
}
