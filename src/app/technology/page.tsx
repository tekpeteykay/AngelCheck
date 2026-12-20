import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PhoneMockups } from "@/components/PhoneMockups";
import { InterestForm } from "@/components/forms/InterestForm";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, Tag } from "@/components/ui";
import { technology } from "@/lib/content";

export const metadata: Metadata = {
  title: "Our Technology — AngelCheck Connect",
  description: "AngelCheck Connect: our proposed secure platform for visit notifications, approved wellbeing summaries and permission-based access.",
};

export default function TechnologyPage() {
  return (
    <>
      <PageHero tag="AngelCheck Connect" title={technology.headline} lead={technology.lead}>
        <CtaButton href="#connect">Ask About AngelCheck Connect</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid items-center gap-16 lg:grid-cols-2">
            <Reveal>
              <Tag>Coming soon</Tag>
              <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">Transparent, accessible and reassuring.</h2>
              <p className="mt-6 text-[16.5px] leading-relaxed text-navy-900/70">{technology.body}</p>
            </Reveal>
            <Reveal delay={100} className="pb-6">
              <PhoneMockups />
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="px-2 sm:px-3">
        <div className="grid gap-3 lg:grid-cols-2">
          <Reveal className="rounded-[1.6rem] bg-lime-500 p-8 sm:rounded-[2rem] sm:p-12">
            <Tag tone="lime">Family app · authorised contacts</Tag>
            <ul className="mt-8 space-y-3">
              {technology.family.map((f) => (
                <li key={f} className="flex items-start gap-3 rounded-2xl bg-white/50 px-4 py-3.5 text-[15.5px] text-navy-900">
                  <Icon name="heartCheck" size={20} className="mt-0.5 shrink-0" /> {f}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={100} className="rounded-[1.6rem] bg-navy-900 p-8 text-white sm:rounded-[2rem] sm:p-12">
            <Tag tone="dark">Staff app · confidential operations</Tag>
            <ul className="mt-8 space-y-3">
              {technology.staff.map((f) => (
                <li key={f} className="flex items-start gap-3 rounded-2xl bg-white/[0.07] px-4 py-3.5 text-[15.5px]">
                  <Icon name="pinCheck" size={20} className="mt-0.5 shrink-0 text-lime-400" /> {f}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-4 lg:grid-cols-2">
            <Reveal className="rounded-[1.75rem] bg-white p-8 sm:p-10">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-lime-400"><Icon name="lockHeart" size={26} /></span>
              <h2 className="mt-8 text-[28px] font-medium text-navy-900 sm:text-[34px]">Privacy-first reporting</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-navy-900/70">{technology.privacy}</p>
            </Reveal>
            <Reveal delay={100} id="connect" className="scroll-mt-28 rounded-[1.75rem] bg-indigo-brand p-8 text-white sm:p-10">
              <h2 className="text-[28px] font-medium sm:text-[34px]">Ask About AngelCheck Connect</h2>
              <p className="mt-3 text-[15.5px] text-white/70">Leave your email and we’ll let you know when the secure web option and app open to authorised customers. No app-store links until it’s operational.</p>
              <div className="mt-6">
                <InterestForm kind="connect-interest" cta="Keep Me Updated" />
              </div>
            </Reveal>
          </div>
        </Container>
      </section>
    </>
  );
}
