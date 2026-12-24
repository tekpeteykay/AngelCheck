import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { EmergencyBanner, ScopeNote } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("howItWorks");
}

export default async function HowItWorksPage() {
  const cms = await getCms();
  const { c } = cms;
  const h = c.howItWorks;
  const on = (s: string) => !cms.hidden[`howItWorks.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={h.hero.tag} title={h.hero.title} lead={<Rich text={h.hero.lead} />} image={h.hero.image} imageAlt={h.hero.imageAlt}>
          <Cta c={h.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("steps") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <ol className="relative space-y-4">
              {c.shared.steps.map((s, n) => (
                <Reveal as="li" key={n} delay={n * 120}>
                  <div className={`grid items-center gap-6 rounded-[1.75rem] p-6 sm:grid-cols-[120px_1fr_auto] sm:p-8 ${n % 2 === 0 ? "bg-white" : "bg-lime-500"}`}>
                    <span className={`font-display text-[56px] font-semibold leading-none ${n % 2 === 0 ? "text-lime-600" : "text-navy-900"}`}>{String(n + 1).padStart(2, "0")}</span>
                    <div>
                      <h2 className="text-[24px] font-medium text-navy-900 sm:text-[28px]">{s.title}</h2>
                      <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-navy-900/70">{s.copy}</p>
                    </div>
                    {n === 0 ? <Cta c={h.steps.firstStepButton} variant="navy" size="sm" /> : null}
                  </div>
                </Reveal>
              ))}
            </ol>
          </Container>
        </section>
      ) : null}

      {on("beforeVisit") ? (
        <section className="px-2 sm:px-3">
          <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem] sm:py-24">
            <Container>
              <div className="grid items-center gap-12 lg:grid-cols-2">
                <Reveal>
                  <Tag tone="dark">{h.beforeVisit.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[42px]">{h.beforeVisit.title}</h2>
                  <p className="mt-6 text-[16.5px] leading-relaxed text-white/75"><Rich text={h.beforeVisit.text} /></p>
                  <div className="mt-8 space-y-4">
                    <ScopeNote tone="dark" />
                  </div>
                </Reveal>
                {h.beforeVisit.image ? (
                  <Reveal delay={120} className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem]">
                    <Media src={h.beforeVisit.image} alt={h.beforeVisit.imageAlt} sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
                  </Reveal>
                ) : null}
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("emergency") ? (
        <section className="py-16">
          <Container>
            <EmergencyBanner />
          </Container>
        </section>
      ) : null}
    </>
  );
}
