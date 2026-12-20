import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { CareersForm } from "@/components/forms/CareersForm";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, Tag } from "@/components/ui";
import { careers, trust } from "@/lib/content";

export const metadata: Metadata = {
  title: "Careers",
  description: "Don’t just find a job. Make a difference. Join AngelCheck as a wellbeing visitor in the West Midlands.",
};

export default function CareersPage() {
  return (
    <>
      <PageHero tag="Careers" title={careers.headline} lead={careers.lead} image="/images/careers.jpg" imageAlt="A smiling AngelCheck team member">
        <CtaButton href="#apply">Join the AngelCheck Team</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-4 lg:grid-cols-3">
            <Reveal className="rounded-[1.75rem] bg-lime-500 p-8 lg:row-span-2">
              <Tag tone="lime">Pay</Tag>
              <p className="mt-8 font-display text-[64px] font-semibold leading-none text-navy-900">£15.50</p>
              <p className="mt-2 text-navy-900/75">per hour, proposed basic pay for competent visitors</p>
              <p className="mt-6 text-[15px] leading-relaxed text-navy-900/80">{careers.pay}</p>
            </Reveal>
            <Reveal delay={80} className="rounded-[1.75rem] bg-white p-8 lg:col-span-2">
              <Tag>What we offer</Tag>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {careers.benefits.map((b) => (
                  <li key={b} className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3.5 text-[15px] text-navy-900">
                    <Icon name="sprout" size={20} className="shrink-0 text-lime-600" /> {b}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={160} className="rounded-[1.75rem] bg-navy-800 p-8 text-white lg:col-span-2">
              <Tag tone="dark">What we look for</Tag>
              <div className="mt-6 flex flex-wrap gap-2">
                {careers.seek.map((s) => (
                  <span key={s} className="rounded-full bg-white/10 px-4 py-2 text-[14.5px]">{s}</span>
                ))}
              </div>
              <p className="mt-5 text-[14.5px] text-white/65">{careers.seekNote} Staff complete applicable vetting, training and sign-off before lone deployment.</p>
            </Reveal>
          </div>
          <div className="mt-4 rounded-[1.75rem] bg-white p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-700">Training you’ll receive</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {trust.training.map((t) => (
                <span key={t} className="rounded-full border border-navy-800/12 px-4 py-2 text-[14px] text-navy-900">{t}</span>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section id="apply" className="scroll-mt-24 px-2 pb-3 sm:px-3">
        <div className="rounded-[1.6rem] bg-mist-200/70 py-20 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <Tag>Register your interest</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">Join the AngelCheck Team</h2>
                <p className="mt-5 text-navy-900/70">We’re building our team ahead of launch. Tell us about yourself and we’ll be in touch as roles open.</p>
                <p className="mt-6 text-[14.5px] text-navy-900/60">Or email <a className="font-semibold text-navy-800 underline" href="mailto:careers@angelcheck.co.uk">careers@angelcheck.co.uk</a></p>
              </div>
              <div className="rounded-[1.75rem] bg-white p-6 sm:p-10">
                <CareersForm />
              </div>
            </div>
          </Container>
        </div>
      </section>
    </>
  );
}
