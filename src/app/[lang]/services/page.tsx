import { Media } from "@/components/Media";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import type { IconName } from "@/components/Icon";
import { ScopeNote } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { ArrowCircle, Container, Cta, IconBadge, Tag } from "@/components/ui";
import { cardPhoto } from "@/lib/service-cards";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("services");
}

export default async function ServicesPage() {
  const cms = await getCms();
  const { c } = cms;
  const p = c.services;
  const on = (s: string) => !cms.hidden[`services.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={p.hero.tag} title={p.hero.title} lead={<Rich text={p.hero.lead} />}>
          <Cta c={p.hero.primary} />
          <Cta c={p.hero.secondary} variant="ghost" />
        </PageHero>
      ) : <div className="h-28" />}

      {on("list") ? (
        <section className="py-20 sm:py-28">
          <Container className="space-y-4">
            {c.shared.services.map((s, n) => (
              <Reveal key={s.slug + n}>
                <article className={`grid overflow-hidden rounded-[1.75rem] lg:grid-cols-2 ${n % 3 === 1 ? "bg-lime-500" : n % 3 === 2 ? "bg-navy-800 text-white" : "bg-white"}`}>
                  <div className={`relative min-h-[280px] bg-navy-800 ${n % 2 === 1 ? "lg:order-2" : ""}`}>
                    {cardPhoto(s).src ? <Media {...cardPhoto(s)} sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" /> : null}
                    <span className="absolute start-5 top-5"><IconBadge name={s.icon as IconName} tone={n % 3 === 1 ? "navy" : "lime"} /></span>
                  </div>
                  <div className="flex flex-col p-8 sm:p-12">
                    {s.tag ? <Tag tone={n % 3 === 2 ? "dark" : n % 3 === 1 ? "lime" : "light"}>{s.tag}</Tag> : null}
                    <h2 className={`mt-6 text-[28px] font-medium leading-[1.12] sm:text-[36px] ${n % 3 === 2 ? "" : "text-navy-900"}`}>{s.title}</h2>
                    <p className={`mt-3 font-display text-[18px] ${n % 3 === 2 ? "text-lime-400" : "text-navy-700"}`}>{s.headline}</p>
                    <p className={`mt-4 text-[16px] leading-relaxed ${n % 3 === 2 ? "text-white/75" : "text-navy-900/70"}`}><Rich text={s.copy} /></p>
                    <div className="mt-auto flex flex-wrap items-center gap-4 pt-8">
                      <Cta c={{ text: s.cta, href: s.ctaHref }} variant={n % 3 === 1 ? "navy" : "lime"} />
                      {s.href && p.list.learnMore ? (
                        <Link href={s.href} className={`group inline-flex items-center gap-2 text-[14.5px] font-semibold ${n % 3 === 2 ? "text-white" : "text-navy-900"}`}>
                          {p.list.learnMore} <ArrowCircle tone={n % 3 === 2 ? "white" : "navy"} className="h-8 w-8" />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
            <ScopeNote />
          </Container>
        </section>
      ) : null}
    </>
  );
}
