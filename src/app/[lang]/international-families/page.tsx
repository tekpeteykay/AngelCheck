import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { InterestForm } from "@/components/forms/InterestForm";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta, sitePlans, getT } from "@/lib/i18n/site";
import { gbp, BILLING_PERIODS_PER_YEAR } from "@/lib/pricing";
import { fill } from "@/lib/cms/merge";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("international");
}

export default async function InternationalPage() {
  const [cms, all] = await Promise.all([getCms(), sitePlans()]);
  const t = await getT();
  const i = cms.c.international;
  const on = (s: string) => !cms.hidden[`international.${s}`];
  const plans = all.filter((p) => p.kind === "international" && p.active);
  return (
    <>
      {on("hero") ? (
        <PageHero tone="indigo" tag={i.hero.tag} title={i.hero.title} lead={<Rich text={i.hero.lead} />} image={i.hero.image} imageAlt={i.hero.imageAlt}>
          <Cta c={i.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("help") || on("includes") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-12 lg:grid-cols-2">
              {on("help") ? (
                <Reveal>
                  <h2><Tag>{i.help.tag}</Tag></h2>
                  <p className="mt-6 text-[17px] leading-relaxed text-navy-900/75"><Rich text={i.help.text} /></p>
                  <div className="mt-8 overflow-hidden rounded-[1.5rem] bg-white">
                    {i.help.groups.map((g, n) => (
                      <div key={n} className={`flex items-start gap-4 p-5 ${n ? "border-t border-navy-900/8" : ""}`}>
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="globe" size={19} /></span>
                        <div>
                          <h3 className="font-semibold text-navy-900">{g.title}</h3>
                          <p className="text-[14.5px] text-navy-900/65">{g.copy}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Reveal>
              ) : <div />}
              {on("includes") ? (
                <Reveal delay={120}>
                  <div className="rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-10">
                    <Tag tone="dark">{i.includes.tag}</Tag>
                    <ul className="mt-6 space-y-3">
                      {i.includes.points.map((x, n) => (
                        <li key={n} className="flex items-start gap-3 text-[15.5px] text-white/85">
                          <Icon name="tick" size={18} className="mt-0.5 shrink-0 text-lime-400" /> {x}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-8 font-display text-[22px] text-lime-400">{i.includes.close}</p>
                  </div>
                  {i.includes.image ? (
                    <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-[1.75rem]">
                      <Media src={i.includes.image} alt={i.includes.imageAlt} sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
                    </div>
                  ) : null}
                </Reveal>
              ) : null}
            </div>
          </Container>
        </section>
      ) : null}

      {on("plans") ? (
        <section className="px-2 sm:px-3">
          <div className="rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem]">
            <Container>
              <div className="text-center">
                <Tag tone="lime">{i.plans.tag}</Tag>
                <h2 className="mx-auto mt-6 max-w-2xl text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{i.plans.title}</h2>
                <p className="mx-auto mt-4 max-w-2xl text-navy-900/75"><Rich text={i.plans.text} /></p>
              </div>
              <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
                {plans.map((p) => (
                  <div key={p.id} className="rounded-[1.5rem] bg-white p-7">
                    <h3 className="text-[24px] font-medium text-navy-900">{p.name}</h3>
                    <p className="mt-1 text-[14px] text-navy-900/70">{p.allowance}</p>
                    <p className="mt-5 font-display text-[40px] font-semibold text-navy-900">
                      {gbp(p.introPence ?? p.standardPence)}
                      <span className="ms-2 text-[14px] font-normal text-navy-900/65">{cms.c.plans.cards.period}</span>
                    </p>
                    <p className="text-[13px] text-navy-900/65">
                      {p.introPence ? `${t("Introductory. Standard {price} / 4 weeks.", { price: gbp(p.standardPence) })} ` : ""}
                      {fill(cms.c.plans.cards.annualText, { annual: gbp((p.introPence ?? p.standardPence) * BILLING_PERIODS_PER_YEAR), periods: BILLING_PERIODS_PER_YEAR })}
                    </p>
                    <p className="mt-4 text-[14.5px] text-navy-900/70">{p.summary}</p>
                  </div>
                ))}
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("register") ? (
        <section id="register" className="scroll-mt-24 py-20 sm:py-28">
          <Container>
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <Tag>{i.register.tag}</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[40px]">{i.register.title}</h2>
                <p className="mt-5 text-navy-900/70"><Rich text={i.register.text} /></p>
                <div className="mt-8 rounded-[1.5rem] bg-navy-900 p-6">
                  <p className="mb-4 text-[15px] font-semibold text-white">{i.register.newsTitle}</p>
                  <InterestForm kind="coverage-interest" area="International plan" cta={i.register.newsButton} />
                </div>
              </div>
              <div className="rounded-[1.75rem] bg-white p-6 sm:p-10">
                <EnquiryForm defaultService="international-plan" />
              </div>
            </div>
          </Container>
        </section>
      ) : null}
    </>
  );
}
