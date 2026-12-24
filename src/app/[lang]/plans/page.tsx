import type { Metadata } from "next";
import Link from "@/components/Link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PlanCards } from "@/components/PlanCards";
import { Icon } from "@/components/Icon";
import { Container, Cta, SectionHeading, Tag } from "@/components/ui";
import { Rich } from "@/components/Rich";
import { getCms, pageMeta, publicPricing, getT } from "@/lib/i18n/site";
import { fill } from "@/lib/cms/merge";
import { FOUNDING_CUSTOMER_LIMIT, gbp } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("plans");
}

// Rebuilt at most once a minute, or straight away when content, prices or founding places change.
export const revalidate = 60;

export default async function PlansPage() {
  const [cms, { plans, founded }] = await Promise.all([getCms(), publicPricing()]);
  const tr = await getT();
  const P = cms.c.plans;
  const on = (s: string) => !cms.hidden[`plans.${s}`];
  const remaining = Math.max(0, FOUNDING_CUSTOMER_LIMIT - founded);
  const subs = plans.filter((p) => p.kind === "subscription" && p.active);
  const intl = plans.filter((p) => p.kind === "international" && p.active);
  const oneOff = plans.filter((p) => p.kind === "one-off" && p.active);

  return (
    <>
      {on("hero") ? (
        <PageHero tag={P.hero.tag} title={P.hero.title} lead={<Rich text={P.hero.lead} />}>
          <Cta c={P.hero.primary} />
          <Cta c={P.hero.secondary} variant="ghost" />
        </PageHero>
      ) : <div className="h-28" />}

      {on("features") ? (
      <section className="py-16">
        <Container>
          <div className="grid gap-3 md:grid-cols-3">
            {P.features.items.map((f, n) => (
              <div key={n} className="flex gap-4 rounded-[1.4rem] bg-white p-6">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name={f.icon as "card"} /></span>
                <div>
                  <p className="font-semibold text-navy-900">{f.title}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-navy-900/65"><Rich text={f.text} /></p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>
      ) : null}

      {on("founding") ? (
      <section id="plans" className="scroll-mt-24 px-2 sm:px-3">
        <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div id="founding" className="scroll-mt-28">
              <SectionHeading tone="dark" tag={P.founding.tag} title={P.founding.title} lead={fill(P.founding.lead, { limit: FOUNDING_CUSTOMER_LIMIT })} />
            </div>
            <div className="mt-12">
              <PlanCards plans={subs} foundingRemaining={remaining} foundingLimit={FOUNDING_CUSTOMER_LIMIT} text={P.cards} />
            </div>
          </Container>
        </div>
      </section>
      ) : null}

      {on("international") ? (
      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeading tag={P.international.tag} title={P.international.title} lead={P.international.lead} />
          </Reveal>
          <div className="mt-12">
            <PlanCards plans={intl} foundingRemaining={remaining} foundingLimit={FOUNDING_CUSTOMER_LIMIT} text={P.cards} dark={false} allowToggle />
          </div>
        </Container>
      </section>
      ) : null}

      {on("oneOff") ? (
      <section className="px-2 sm:px-3">
        <div className="rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem] sm:py-24">
          <Container>
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <Reveal>
                <Tag tone="lime">{P.oneOff.tag}</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{P.oneOff.title}</h2>
                <p className="mt-5 text-[16px] leading-relaxed text-navy-900/75"><Rich text={P.oneOff.text} /></p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Cta c={P.oneOff.primary} variant="navy" />
                  <Cta c={P.oneOff.secondary} variant="white" />
                </div>
              </Reveal>
              <Reveal delay={100}>
                <div className="overflow-x-auto rounded-[1.5rem] bg-white">
                  <table className="w-full text-start text-[14px] sm:text-[15px]">
                    <caption className="sr-only">{tr("Individual and one-off service prices")}</caption>
                    <thead className="bg-navy-900 text-white">
                      <tr>
                        <th scope="col" className="px-2.5 py-4 sm:px-5 font-semibold">{P.oneOff.colService}</th>
                        <th scope="col" className="px-2.5 py-4 sm:px-5 text-end font-semibold">{P.oneOff.colIntro}</th>
                        <th scope="col" className="px-2.5 py-4 sm:px-5 text-end font-semibold">{P.oneOff.colStandard}</th>
                        <th scope="col" className="px-2.5 py-4 sm:px-5"><span className="sr-only">{P.oneOff.bookText}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-900/8">
                      {oneOff.map((p) => (
                        <tr key={p.id}>
                          <th scope="row" className="px-2.5 py-4 sm:px-5 font-medium text-navy-900">{p.name}</th>
                          <td className="px-2.5 py-4 sm:px-5 text-end font-display font-semibold text-lime-600">{p.introPence ? gbp(p.introPence) : "—"}</td>
                          <td className="px-2.5 py-4 sm:px-5 text-end font-display font-semibold text-navy-900">{gbp(p.standardPence)}</td>
                          <td className="px-2.5 py-4 sm:px-5 text-end">
                            {p.id.startsWith("welfare") ? (
                              <Link href="/welfare-checks#request" className="whitespace-nowrap rounded-full bg-mist px-3 py-2 text-[13px] sm:px-4 font-semibold text-navy-900 hover:bg-mist-200">{P.oneOff.requestText}</Link>
                            ) : (
                              <Link href={`/book?plan=${p.id}`} className="whitespace-nowrap rounded-full bg-navy-800 px-3 py-2 text-[13px] sm:px-4 font-semibold text-white hover:bg-navy-700">{P.oneOff.bookText}</Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
            </div>
          </Container>
        </div>
      </section>
      ) : null}

      {on("smallPrint") ? (
      <section className="py-20">
        <Container>
          <div className="rounded-[1.75rem] bg-white p-8 sm:p-10">
            <h2 className="text-[24px] font-medium text-navy-900">{P.smallPrint.title}</h2>
            <ul className="mt-6 grid gap-4 text-[15px] leading-relaxed text-navy-900/70 md:grid-cols-2 [&_a]:text-navy-800">
              {P.smallPrint.points.map((x, n) => (
                <li key={n}><Rich text={x} /></li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
      ) : null}
    </>
  );
}
