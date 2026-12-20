import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Container, CtaButton, EmergencyBanner, ScopeNote, Tag } from "@/components/ui";
import { steps } from "@/lib/content";

export const metadata: Metadata = {
  title: "How It Works",
  description: "Reassurance made simple: tell us your needs, we personalise your service, meet your AngelCheck visitor and receive authorised updates.",
};

export default function HowItWorksPage() {
  return (
    <>
      <PageHero tag="How it works" title="Reassurance made simple." lead="From your first conversation to ongoing peace of mind, here is how AngelCheck works." image="/images/hero-2.jpg" imageAlt="An AngelCheck visitor chatting with an older man at home">
        <CtaButton href="/arrange-a-visit">Let’s Get Started</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <ol className="relative space-y-4">
            {steps.map((s, n) => (
              <Reveal as="li" key={s.title} delay={n * 120}>
                <div className={`grid items-center gap-6 rounded-[1.75rem] p-6 sm:grid-cols-[120px_1fr_auto] sm:p-8 ${n % 2 === 0 ? "bg-white" : "bg-lime-500"}`}>
                  <span className={`font-display text-[56px] font-semibold leading-none ${n % 2 === 0 ? "text-lime-600" : "text-navy-900"}`}>{String(n + 1).padStart(2, "0")}</span>
                  <div>
                    <h2 className="text-[24px] font-medium text-navy-900 sm:text-[28px]">{s.title}</h2>
                    <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-navy-900/70">{s.copy}</p>
                  </div>
                  {n === 0 ? <CtaButton href="/arrange-a-visit" variant="navy" size="sm">Start here</CtaButton> : null}
                </div>
              </Reveal>
            ))}
          </ol>
        </Container>
      </section>

      <section className="px-2 sm:px-3">
        <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <Reveal>
                <Tag tone="dark">Before your first visit</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[42px]">Suitability first. Payment second.</h2>
                <p className="mt-6 text-[16.5px] leading-relaxed text-white/75">
                  We assess suitability, agree support with the adult receiving it and confirm availability in your area before anything is booked. Only then do we send a secure Stripe payment link for your chosen plan or visit.
                </p>
                <div className="mt-8 space-y-4">
                  <ScopeNote tone="dark" />
                </div>
              </Reveal>
              <Reveal delay={100} className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem]">
                <Image src="/images/card-about.jpg" alt="A visitor and client sharing a cup of tea" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
              </Reveal>
            </div>
          </Container>
        </div>
      </section>

      <section className="py-16">
        <Container>
          <EmergencyBanner />
        </Container>
      </section>
    </>
  );
}
