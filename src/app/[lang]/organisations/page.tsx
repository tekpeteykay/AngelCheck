import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PartnershipForm } from "@/components/forms/PartnershipForm";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("organisations");
}

export default async function OrganisationsPage() {
  const cms = await getCms();
  const o = cms.c.organisations;
  const email = cms.c.settings.contact.partnershipsEmail;
  const on = (s: string) => !cms.hidden[`organisations.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={o.hero.tag} title={o.hero.title} lead={<Rich text={o.hero.lead} />} image={o.hero.image} imageAlt={o.hero.imageAlt}>
          <Cta c={o.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("partners") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <Reveal className="text-center">
              <Tag>{o.partners.tag}</Tag>
              <h2 className="mx-auto mt-6 max-w-2xl text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{o.partners.title}</h2>
            </Reveal>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {o.partners.items.map((p, n) => (
                <Reveal key={n} delay={(n % 4) * 120}>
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
      ) : null}

      {on("partner") ? (
        <section id="partner" className="scroll-mt-24 px-2 pb-3 sm:px-3">
          <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem] sm:py-24">
            <Container>
              <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <Tag tone="dark">{o.partner.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[42px]">{o.partner.title}</h2>
                  <p className="mt-6 text-[16px] leading-relaxed text-white/75"><Rich text={o.partner.text} /></p>
                  {email ? (
                    <p className="mt-6 text-[14.5px] text-white/60">
                      {o.partner.emailPrompt} <a href={`mailto:${email}`} className="font-semibold text-lime-400">{email}</a>
                    </p>
                  ) : null}
                  {o.partner.image ? (
                    <div className="relative mt-8 hidden aspect-[4/3] overflow-hidden rounded-[1.5rem] lg:block">
                      <Media src={o.partner.image} alt={o.partner.imageAlt} sizes="35vw" className="object-cover" />
                    </div>
                  ) : null}
                </div>
                <div className="rounded-[1.75rem] bg-white/[0.05] p-6 ring-1 ring-white/10 sm:p-10">
                  <PartnershipForm />
                </div>
              </div>
            </Container>
          </div>
        </section>
      ) : null}
    </>
  );
}
