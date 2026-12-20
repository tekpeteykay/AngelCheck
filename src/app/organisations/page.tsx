import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PartnershipForm } from "@/components/forms/PartnershipForm";
import { Icon } from "@/components/Icon";
import { Container, CtaButton, Tag } from "@/components/ui";
import { organisations } from "@/lib/content";

export const metadata: Metadata = {
  title: "Organisations & Partnerships",
  description: "Flexible, person-centred wellbeing programmes for local authorities, housing associations, universities, charities and employers.",
};

export default function OrganisationsPage() {
  return (
    <>
      <PageHero tag="Organisations" title={organisations.headline} lead={organisations.lead} image="/images/service-organisations.jpg" imageAlt="A professional meeting around a table">
        <CtaButton href="#partner">Discuss a Partnership</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container>
          <Reveal className="text-center">
            <Tag>Potential partners</Tag>
            <h2 className="mx-auto mt-6 max-w-2xl text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">Proposed service opportunities.</h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {organisations.partners.map((p, n) => (
              <Reveal key={p.title} delay={(n % 4) * 120}>
                <div className={`flex h-full flex-col rounded-[1.5rem] p-6 ${n === 1 ? "bg-lime-500" : n === 6 ? "bg-navy-800 text-white" : "bg-white"}`}>
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${n === 1 ? "bg-navy-900 text-lime-400" : "bg-lime-500 text-navy-900"}`}>
                    <Icon name="blocks" size={20} />
                  </span>
                  <h3 className={`mt-10 text-[19px] font-medium ${n === 6 ? "" : "text-navy-900"}`}>{p.title}</h3>
                  <p className={`mt-2 text-[14.5px] ${n === 6 ? "text-white/70" : "text-navy-900/65"}`}>{p.copy}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section id="partner" className="scroll-mt-24 px-2 pb-3 sm:px-3">
        <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <Tag tone="dark">Partnerships</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[42px]">Let’s build something meaningful together.</h2>
                <p className="mt-6 text-[16px] leading-relaxed text-white/75">{organisations.offer}</p>
                <p className="mt-6 text-[14.5px] text-white/60">
                  Prefer email? <a href="mailto:partnerships@angelcheck.co.uk" className="font-semibold text-lime-400">partnerships@angelcheck.co.uk</a>
                </p>
                <div className="relative mt-8 hidden aspect-[4/3] overflow-hidden rounded-[1.5rem] lg:block">
                  <Image src="/images/card-about.jpg" alt="" fill sizes="35vw" className="object-cover" />
                </div>
              </div>
              <div className="rounded-[1.75rem] bg-white/[0.05] p-6 ring-1 ring-white/10 sm:p-10">
                <PartnershipForm />
              </div>
            </div>
          </Container>
        </div>
      </section>
    </>
  );
}
