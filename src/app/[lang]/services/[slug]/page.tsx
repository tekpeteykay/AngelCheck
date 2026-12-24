import { Media } from "@/components/Media";
import { mediaKind } from "@/lib/media-kind";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Icon, type IconName } from "@/components/Icon";
import { EmergencyBanner, ScopeNote } from "@/components/Notices";
import { Rich, plain } from "@/components/Rich";
import { ArrowCircle, Container, Cta, IconBadge, Tag } from "@/components/ui";
import { alternatePhotos, cardPhoto } from "@/lib/service-cards";
import { alternates, getCms, getContent, sitePlans, getT } from "@/lib/i18n/site";
import { defaults } from "@/lib/cms/defaults";
import { gbp } from "@/lib/pricing";

const slugOf = (href: string) => (href.startsWith("/services/") ? href.slice("/services/".length).split(/[?#]/)[0] : "");

export function generateStaticParams() {
  return defaults.shared.services.map((s) => slugOf(s.href)).filter(Boolean).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const s = (await getContent()).shared.services.find((x) => slugOf(x.href) === slug);
  if (!s) return {};
  const description = plain(`${s.headline} ${s.copy}`);
  return { title: s.title, description, alternates: await alternates(`/services/${slug}`), openGraph: { type: "website", title: s.title, description, images: s.image && mediaKind(s.image) === "image" ? [{ url: s.image, alt: s.imageAlt || s.title }] : undefined } };
}

export default async function ServicePage({ params }: PageProps<"/[lang]/services/[slug]">) {
  const { slug } = await params;
  const cms = await getCms();
  const { c } = cms;
  const s = c.shared.services.find((x) => slugOf(x.href) === slug);
  if (!s) notFound();
  const t = await getT();
  const d = c.serviceDetail;
  const on = (k: string) => !cms.hidden[`serviceDetail.${k}`];
  const plans = await sitePlans();
  const oneOff = plans.filter((p) => p.kind === "one-off" && !p.id.startsWith("welfare") && p.active);
  const others = alternatePhotos(c.shared.services.filter((x) => x !== s), c.serviceDetail.others.count ?? 3);
  // Tells Google what this service is and where it's offered.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.title,
    description: plain(`${s.headline} ${s.copy}`),
    provider: { "@type": "LocalBusiness", name: c.settings.brand.name },
    areaServed: c.settings.coverage.areas.map((a) => a.name),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {on("hero") ? (
        <PageHero tag={s.tag} title={s.title} lead={s.headline} image={s.image} imageAlt={s.imageAlt}>
          <Cta c={{ text: s.cta, href: s.ctaHref }} />
          <Cta c={d.hero.secondary} variant="ghost" />
        </PageHero>
      ) : <div className="h-28" />}

      {on("includes") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-12 lg:grid-cols-2">
              <Reveal>
                <Tag>{d.includes.tag}</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{s.headline}</h2>
                <p className="mt-6 text-[17px] leading-relaxed text-navy-900/70"><Rich text={s.copy} /></p>
              </Reveal>
              <Reveal delay={120}>
                <ul className="grid gap-3">
                  {s.points.map((p, n) => (
                    <li key={n} className="flex items-center gap-4 rounded-[1.2rem] bg-white p-5">
                      <IconBadge name={s.icon as IconName} />
                      <span className="text-[16px] font-medium text-navy-900">{p}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("visits") ? (
        <section className="px-2 sm:px-3">
          <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem]">
            <Container>
              <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
                <Reveal>
                  <Tag tone="dark">{d.visits.tag}</Tag>
                  <h2 className="mt-6 text-[30px] font-medium leading-[1.1] sm:text-[40px]">{d.visits.title}</h2>
                  <p className="mt-5 text-white/70"><Rich text={d.visits.lead} /></p>
                  <div className="mt-8 flex flex-wrap gap-3"><Cta c={d.visits.primary} /><Cta c={d.visits.secondary} variant="ghost" /></div>
                </Reveal>
                <Reveal delay={120}>
                  <ul className="divide-y divide-white/10 overflow-hidden rounded-[1.4rem] bg-white/[0.05]">
                    {oneOff.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-4 px-6 py-5">
                        <span>
                          <span className="block font-medium">{p.name}</span>
                          <span className="text-[13px] text-white/55">{p.summary}</span>
                        </span>
                        <span className="text-end">
                          {p.introPence ? <span className="block font-display text-[22px] font-semibold text-lime-400">{gbp(p.introPence)}</span> : null}
                          <span className={p.introPence ? "text-[13px] text-white/55" : "font-display text-[22px] font-semibold text-lime-400"}>
                            {p.introPence ? t("Standard {price}", { price: gbp(p.standardPence) }) : gbp(p.standardPence)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("steps") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <Reveal><Tag>{d.steps.tag}</Tag></Reveal>
            <div className="mt-8 grid gap-4 md:grid-cols-5">
              {c.shared.steps.map((st, n) => (
                <Reveal key={n} delay={n * 120}>
                  <div className="h-full rounded-[1.4rem] bg-white p-5">
                    <span className="font-display text-[14px] font-semibold text-lime-600">{String(n + 1).padStart(2, "0")}</span>
                    <h3 className="mt-6 text-[17px] font-medium text-navy-900">{st.title}</h3>
                    <p className="mt-2 text-[14px] text-navy-900/65">{st.copy}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              <ScopeNote />
              <EmergencyBanner compact />
            </div>
          </Container>
        </section>
      ) : null}

      {on("others") ? (
        <section className="pb-20 sm:pb-28">
          <Container>
            <h2 className="text-[26px] font-medium text-navy-900">{d.others.title}</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {others.map((o, n) => (
                <Link key={n} href={o.href || "/services"} className="group relative block aspect-[16/11] overflow-hidden rounded-[1.5rem] bg-navy-800">
                  {cardPhoto(o).src ? <Media {...cardPhoto(o)} sizes="33vw" className="object-cover transition duration-700 group-hover:scale-105" /> : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 to-transparent" />
                  <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-white">
                    <span className="text-[18px] font-medium">{o.title}</span>
                    <ArrowCircle tone="lime" />
                  </div>
                </Link>
              ))}
            </div>
            {d.others.note ? <p className="mt-6 flex items-center gap-2 text-[14px] text-navy-900/70"><Icon name="halo" size={18} /> {d.others.note}</p> : null}
          </Container>
        </section>
      ) : null}
    </>
  );
}
