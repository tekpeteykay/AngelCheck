import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Rich } from "@/components/Rich";
import { Container, Cta, IconBadge, SectionHeading, Tag } from "@/components/ui";
import type { IconName } from "@/components/Icon";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("trust");
}

export default async function TrustPage() {
  const cms = await getCms();
  const { c } = cms;
  const t = c.trust;
  const on = (s: string) => !cms.hidden[`trust.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={t.hero.tag} title={t.hero.title} lead={<Rich text={t.hero.lead} />} image={t.hero.image} imageAlt={t.hero.imageAlt}>
          <Cta c={t.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("commitments") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {c.shared.trustCommitments.map((x, n) => (
                <Reveal key={n} delay={(n % 4) * 120}>
                  <div className="flex h-full flex-col rounded-[1.5rem] bg-white p-3">
                    <div className="p-3"><IconBadge name={x.icon as IconName} /></div>
                    <div className="mt-10 flex-1 rounded-[1.1rem] bg-mist p-5">
                      <h2 className="text-[18px] font-medium text-navy-900">{x.title}</h2>
                      <p className="mt-2 text-[14px] leading-relaxed text-navy-900/70">{x.copy}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      {on("people") ? (
        <section className="px-2 sm:px-3">
          <div className="rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem] sm:py-24">
            <Container>
              <div className="grid gap-12 lg:grid-cols-2">
                <Reveal>
                  <Tag tone="lime">{t.people.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[44px]">{t.people.title}</h2>
                  {t.people.paragraphs.map((p, n) => (
                    <p key={n} className="mt-5 text-[16.5px] leading-relaxed text-navy-900/80"><Rich text={p} /></p>
                  ))}
                </Reveal>
                <Reveal delay={120}>
                  <div className="rounded-[1.5rem] bg-navy-900 p-7 text-white sm:p-9">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">{t.people.frameworkTitle}</p>
                    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                      {c.shared.training.map((x, n) => (
                        <li key={n} className="rounded-2xl bg-white/[0.07] px-4 py-3 text-[14.5px]">{x}</li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("verified") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid items-center gap-12 lg:grid-cols-2">
              {t.verified.image ? (
                <Reveal className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem]">
                  <Media src={t.verified.image} alt={t.verified.imageAlt} sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
                </Reveal>
              ) : <div />}
              <Reveal delay={120}>
                <SectionHeading align="left" tag={t.verified.tag} title={t.verified.title} />
                {t.verified.paragraphs.map((p, n) => (
                  <p key={n} className="mt-5 text-[16px] leading-relaxed text-navy-900/70"><Rich text={p} /></p>
                ))}
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}
    </>
  );
}
