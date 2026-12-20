import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, ScopeNote, Tag } from "@/components/ui";
import { about, brand } from "@/lib/content";

export const metadata: Metadata = {
  title: "About Us",
  description: "AngelCheck was founded on a simple belief: no one should feel forgotten because the people who love them cannot always be there.",
};

export default function AboutPage() {
  return (
    <>
      <PageHero tag="About AngelCheck" title={about.headline} lead={about.paragraphs[0]} image="/images/about.jpg" imageAlt="An AngelCheck visitor and an older woman looking at a photo album together">
        <CtaButton href="/how-it-works">Let’s Get Started</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal>
              <Tag>Our story</Tag>
              <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">Modern life has changed the way families live.</h2>
              <p className="mt-6 rounded-2xl bg-lime-300/50 px-5 py-4 text-[14.5px] text-navy-900">{about.status}</p>
            </Reveal>
            <Reveal delay={100} className="space-y-5 text-[17px] leading-relaxed text-navy-900/75">
              {about.paragraphs.slice(1).map((p) => (
                <p key={p}>{p}</p>
              ))}
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="px-2 sm:px-3">
        <div className="grid gap-3 lg:grid-cols-2">
          <Reveal className="rounded-[1.6rem] bg-navy-900 p-8 text-white sm:rounded-[2rem] sm:p-14">
            <div className="flex items-center justify-between">
              <Tag tone="dark">Vision</Tag>
              <Icon name="halo" size={30} className="text-lime-400" />
            </div>
            <p className="mt-10 font-display text-[26px] leading-snug sm:text-[32px]">{about.vision}</p>
          </Reveal>
          <Reveal delay={100} className="rounded-[1.6rem] bg-lime-500 p-8 text-navy-900 sm:rounded-[2rem] sm:p-14">
            <div className="flex items-center justify-between">
              <Tag tone="lime">Mission</Tag>
              <Icon name="heartCheck" size={30} />
            </div>
            <p className="mt-10 font-display text-[26px] leading-snug sm:text-[32px]">{about.mission}</p>
          </Reveal>
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <Container>
          <Reveal className="text-center">
            <Tag>Our values</Tag>
            <h2 className="mx-auto mt-6 max-w-2xl text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[44px]">What guides every visit.</h2>
          </Reveal>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {about.values.map((v, n) => (
              <Reveal key={v.title} delay={(n % 4) * 120}>
                <div className={`flex h-full flex-col rounded-[1.5rem] p-6 ${n === 0 ? "bg-navy-800 text-white" : "bg-white"}`}>
                  <span className={`font-display text-[14px] font-semibold ${n === 0 ? "text-lime-400" : "text-lime-600"}`}>{String(n + 1).padStart(2, "0")}</span>
                  <h3 className={`mt-10 text-[22px] font-medium ${n === 0 ? "" : "text-navy-900"}`}>{v.title}</h3>
                  <p className={`mt-2 text-[15px] ${n === 0 ? "text-white/70" : "text-navy-900/65"}`}>{v.copy}</p>
                </div>
              </Reveal>
            ))}
            <Reveal delay={210}>
              <div className="relative h-full min-h-[200px] overflow-hidden rounded-[1.5rem]">
                <Image src="/images/card-about.jpg" alt="" fill sizes="25vw" className="object-cover" />
              </div>
            </Reveal>
          </div>
          <div className="mt-12">
            <ScopeNote />
          </div>
        </Container>
      </section>

      <section className="px-2 pb-3 sm:px-3">
        <div className="arc-deco rounded-[1.6rem] bg-indigo-brand px-6 py-20 text-center text-white sm:rounded-[2rem]">
          <p className="mx-auto max-w-3xl font-display text-[28px] leading-snug sm:text-[40px]">{brand.positioning.join(" ")}</p>
          <p className="mt-4 text-lime-400">{brand.closing}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <CtaButton href="/arrange-a-visit">Arrange a Visit</CtaButton>
            <CtaButton href="/careers" variant="ghost">Join the AngelCheck Team</CtaButton>
          </div>
        </div>
      </section>
    </>
  );
}
