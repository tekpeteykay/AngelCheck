import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Container, CtaButton, IconBadge, SectionHeading, Tag } from "@/components/ui";
import type { IconName } from "@/components/Icon";
import { trust } from "@/lib/content";

export const metadata: Metadata = {
  title: "Trust & Safeguarding",
  description: "Safeguarding, vetting, training and Verified Visit Assurance at the heart of every AngelCheck visit.",
};

export default function TrustPage() {
  return (
    <>
      <PageHero tag="Trust & safeguarding" title={trust.headline} lead="Safeguarding and risk assessment sit at the heart of everything we do." image="/images/trust.jpg" imageAlt="A professional AngelCheck visitor in a navy uniform with photo identification">
        <CtaButton href="/arrange-a-visit">Arrange a Visit</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trust.commitments.map((c, n) => (
              <Reveal key={c.title} delay={(n % 4) * 120}>
                <div className="flex h-full flex-col rounded-[1.5rem] bg-white p-3">
                  <div className="p-3"><IconBadge name={c.icon as IconName} /></div>
                  <div className="mt-10 flex-1 rounded-[1.1rem] bg-mist p-5">
                    <h2 className="text-[18px] font-medium text-navy-900">{c.title}</h2>
                    <p className="mt-2 text-[14px] leading-relaxed text-navy-900/70">{c.copy}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="px-2 sm:px-3">
        <div className="rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-2">
              <Reveal>
                <Tag tone="lime">Our people</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[44px]">{trust.peopleHeadline}</h2>
                {trust.people.map((p) => (
                  <p key={p} className="mt-5 text-[16.5px] leading-relaxed text-navy-900/80">{p}</p>
                ))}
              </Reveal>
              <Reveal delay={100}>
                <div className="rounded-[1.5rem] bg-navy-900 p-7 text-white sm:p-9">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">Development framework</p>
                  <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                    {trust.training.map((t) => (
                      <li key={t} className="rounded-2xl bg-white/[0.07] px-4 py-3 text-[14.5px]">{t}</li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            </div>
          </Container>
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <Reveal className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem]">
              <Image src="/images/service-welfare.jpg" alt="A visitor arriving at a client’s front door" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
            </Reveal>
            <Reveal delay={100}>
              <SectionHeading align="left" tag="Verified Visit Assurance" title="Accountability you can rely on." />
              {trust.verified.map((p) => (
                <p key={p} className="mt-5 text-[16px] leading-relaxed text-navy-900/70">{p}</p>
              ))}
            </Reveal>
          </div>
        </Container>
      </section>
    </>
  );
}
