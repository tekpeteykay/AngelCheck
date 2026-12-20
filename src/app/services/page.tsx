import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import type { IconName } from "@/components/Icon";
import { ArrowCircle, Container, CtaButton, IconBadge, ScopeNote, Tag } from "@/components/ui";
import { services } from "@/lib/content";

export const metadata: Metadata = {
  title: "Our Services",
  description: "Regular wellbeing visits, companionship, one-off welfare checks, independent living support, international family reassurance and organisational programmes.",
};

export default function ServicesPage() {
  return (
    <>
      <PageHero tag="Our services" title="Whatever the distance. Whatever the circumstances. We’re here to help." lead="Our flexible services are designed around individual needs, whether you require a single welfare visit, regular companionship or ongoing family reassurance.">
        <CtaButton href="/arrange-a-visit">Arrange a Visit</CtaButton>
        <CtaButton href="/plans" variant="ghost">Explore Plans</CtaButton>
      </PageHero>

      <section className="py-20 sm:py-28">
        <Container className="space-y-4">
          {services.map((s, n) => (
            <Reveal key={s.slug}>
              <article className={`grid overflow-hidden rounded-[1.75rem] lg:grid-cols-2 ${n % 3 === 1 ? "bg-lime-500" : n % 3 === 2 ? "bg-navy-800 text-white" : "bg-white"}`}>
                <div className={`relative min-h-[280px] ${n % 2 === 1 ? "lg:order-2" : ""}`}>
                  <Image src={s.image} alt="" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
                  <span className="absolute left-5 top-5"><IconBadge name={s.icon as IconName} tone={n % 3 === 1 ? "navy" : "lime"} /></span>
                </div>
                <div className="flex flex-col p-8 sm:p-12">
                  <Tag tone={n % 3 === 2 ? "dark" : n % 3 === 1 ? "lime" : "light"}>{s.tag}</Tag>
                  <h2 className={`mt-6 text-[28px] font-medium leading-[1.12] sm:text-[36px] ${n % 3 === 2 ? "" : "text-navy-900"}`}>{s.title}</h2>
                  <p className={`mt-3 font-display text-[18px] ${n % 3 === 2 ? "text-lime-400" : "text-navy-700"}`}>{s.headline}</p>
                  <p className={`mt-4 text-[16px] leading-relaxed ${n % 3 === 2 ? "text-white/75" : "text-navy-900/70"}`}>{s.copy}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-4 pt-8">
                    <CtaButton href={s.ctaHref} variant={n % 3 === 1 ? "navy" : "lime"}>{s.cta}</CtaButton>
                    <Link href={s.href} className={`group inline-flex items-center gap-2 text-[14.5px] font-semibold ${n % 3 === 2 ? "text-white" : "text-navy-900"}`}>
                      Learn more <ArrowCircle tone={n % 3 === 2 ? "white" : "navy"} className="h-8 w-8" />
                    </Link>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
          <ScopeNote />
        </Container>
      </section>
    </>
  );
}
