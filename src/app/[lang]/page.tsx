import { Media } from "@/components/Media";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { CountUp } from "@/components/CountUp";
import { Hero } from "@/components/Hero";
import { Icon, type IconName } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { PlanCards } from "@/components/PlanCards";
import { CoverageChecker } from "@/components/CoverageChecker";
import { Faq } from "@/components/Faq";
import { PhoneMockups } from "@/components/PhoneMockups";
import { FilmPlayer } from "@/components/FilmPlayer";
import { EmergencyBanner } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { ArrowCircle, Container, Cta, IconBadge, SectionHeading, Tag } from "@/components/ui";
import { cardPhoto } from "@/lib/service-cards";
import { getCms, pageMeta, publicPricing } from "@/lib/i18n/site";
import { fill } from "@/lib/cms/merge";
import { FOUNDING_CUSTOMER_LIMIT } from "@/lib/pricing";

// Rebuilt at most once a minute, or straight away when content, prices or founding places change.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const m = await pageMeta("home");
  return { ...(m.title ? { title: { absolute: m.title } } : {}), description: m.description, alternates: m.alternates, openGraph: m.openGraph };
}

const heartMask =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M50 96C20 77 0 57 0 33 0 15 14 3 30 3c10 0 16 5 20 12 4-7 10-12 20-12 16 0 30 12 30 30 0 24-20 44-50 63Z'/%3E%3C/svg%3E\")";

export default async function HomePage() {
  const [cms, { plans, founded }] = await Promise.all([getCms(), publicPricing()]);
  const { c } = cms;
  const h = c.home;
  const on = (s: string) => !cms.hidden[`home.${s}`];
  const subs = plans.filter((p) => p.kind === "subscription" && p.active);
  const remaining = Math.max(0, FOUNDING_CUSTOMER_LIMIT - founded);

  return (
    <>
      {on("hero") ? <Hero hero={h.hero} /> : <div className="h-28" />}

      {on("cards") ? (
        <section className="py-16 sm:py-24">
          <Container>
            <div className={`grid gap-4 ${h.cards.items.length === 1 ? "" : h.cards.items.length === 2 || h.cards.items.length === 4 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
              {h.cards.items.map((card, n) => {
                const places = card.showFoundingPlaces ? (remaining > 0 ? fill(card.placesText, { remaining, limit: FOUNDING_CUSTOMER_LIMIT }) : card.fullText) : "";
                const lime = card.style.toLowerCase().startsWith("lime");
                return (
                  <Reveal key={n} delay={(n % 3) * 120}>
                    {lime ? (
                      <Link href={card.href || "/"} className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-lime-500 p-6 transition hover:-translate-y-1">
                        {card.image ? (
                          <div className="relative mx-auto aspect-square w-[88%]" style={{ maskImage: heartMask, WebkitMaskImage: heartMask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }}>
                            <Media src={card.image} alt={card.imageAlt} sizes="(min-width: 768px) 30vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                          </div>
                        ) : null}
                        <div className="mt-auto pt-6">
                          {card.tag ? <Tag tone="lime">{card.tag}</Tag> : null}
                          <div className="mt-4 flex items-end justify-between gap-4">
                            <h2 className="text-[22px] font-medium leading-snug text-navy-900">{card.title}</h2>
                            <ArrowCircle tone="white" />
                          </div>
                          {places ? <p className="mt-2 text-[13.5px] text-navy-900/75">{places}</p> : null}
                        </div>
                      </Link>
                    ) : (
                      <Link href={card.href || "/"} className="group flex h-full flex-col rounded-[1.75rem] bg-white p-6 transition hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_rgba(8,21,64,0.35)]">
                        <div className="flex items-start justify-between gap-4">
                          {card.tag ? <Tag>{card.tag}</Tag> : <span />}
                          <ArrowCircle tone="navy" />
                        </div>
                        <h2 className="mt-5 text-[22px] font-medium leading-snug text-navy-900">{card.title}</h2>
                        {places ? <p className="mt-2 text-[13.5px] text-navy-900/65">{places}</p> : null}
                        {card.image ? (
                          <div className="relative mt-6 aspect-[4/3] flex-1 overflow-hidden rounded-[1.25rem]">
                            <Media tall="desktop" src={card.image} alt={card.imageAlt} sizes="(min-width: 768px) 30vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                          </div>
                        ) : null}
                      </Link>
                    )}
                  </Reveal>
                );
              })}
            </div>
          </Container>
        </section>
      ) : null}

      {on("story") ? (
        <section className="px-2 sm:px-3">
          <div className="arc-deco overflow-hidden rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem] sm:py-28">
            <Container>
              <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-20">
                <Reveal>
                  <Tag tone="dark">{h.story.tag}</Tag>
                  <h2 className="mt-6 text-balance text-[34px] font-medium leading-[1.1] sm:text-[48px]">{h.story.title}</h2>
                  <p className="mt-6 text-[15px] font-semibold uppercase tracking-[0.12em] text-lime-400">{h.story.strap}</p>
                </Reveal>
                <Reveal delay={120} className="space-y-5 text-[16.5px] leading-relaxed text-white/75">
                  {h.story.paragraphs.map((p, n) => (
                    <p key={n}><Rich text={p} /></p>
                  ))}
                  <p className="font-display text-[21px] leading-snug text-white">{h.story.close}</p>
                  <div className="pt-3">
                    <Cta c={h.story.button} />
                  </div>
                </Reveal>
              </div>
              {h.story.stats.length ? (
                <div className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-[1.4rem] bg-white/10 lg:grid-cols-4">
                  {h.story.stats.map((s, n) => (
                    <div key={n} className="bg-navy-900 p-6 sm:p-8">
                      <span className="inline-flex rounded-xl bg-white px-3 py-1.5 font-display text-[26px] font-semibold text-navy-900">
                        <span className="text-lime-600"><CountUp value={s.value} /></span>
                      </span>
                      <p className="mt-4 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/60">{s.label}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </Container>
          </div>
        </section>
      ) : null}

      {on("film") && h.film.video ? (
        <section className="py-20 sm:py-28">
          <Container>
            <Reveal>
              <SectionHeading tag={h.film.tag} title={h.film.title} lead={h.film.text} />
            </Reveal>
            <Reveal delay={120} className="mt-12">
              <FilmPlayer
                video={h.film.video}
                videoMobile={h.film.videoMobile}
                poster={h.film.poster}
                captions={h.film.captions}
                title={h.film.title}
                playLabel={h.film.playLabel}
                pauseLabel={h.film.pauseLabel}
              />
            </Reveal>
            <Reveal delay={240} className="mt-6 flex flex-col items-center gap-5 text-center">
              {h.film.notice ? <p className="text-[13px] text-navy-900/70">{h.film.notice}</p> : null}
              <Cta c={h.film.button} />
            </Reveal>
          </Container>
        </section>
      ) : null}

      {on("services") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <Reveal>
              <SectionHeading tag={h.services.tag} title={h.services.title} lead={h.services.lead} />
            </Reveal>
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.shared.services.map((s, n) => (
                <Reveal key={s.slug + n} delay={(n % 3) * 120}>
                  <Link href={s.href || "/services"} className="group relative block aspect-[4/5] overflow-hidden rounded-[1.6rem] bg-navy-800">
                    {cardPhoto(s).src ? <Media tall {...cardPhoto(s)} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" /> : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/20 to-transparent" />
                    <span className="absolute start-5 top-5">
                      <IconBadge name={s.icon as IconName} />
                    </span>
                    {s.tag ? <span className="absolute end-5 top-5 rounded-full bg-white/85 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-navy-900 backdrop-blur">{s.tag}</span> : null}
                    <div className="absolute inset-x-3 bottom-3 rounded-[1.2rem] bg-white/12 p-5 text-white backdrop-blur-md transition group-hover:bg-white group-hover:text-navy-900">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <h3 className="text-[20px] font-medium leading-snug">{s.title}</h3>
                          <p className="mt-1.5 text-[13.5px] opacity-80">{s.headline}</p>
                        </div>
                        <ArrowCircle tone="lime" />
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      {on("audiences") ? (
        <section className="px-2 sm:px-3">
          <div className="overflow-hidden rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem] sm:py-28">
            <Container>
              <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
                <Reveal className="max-w-2xl">
                  <Tag tone="lime">{h.audiences.tag}</Tag>
                  <h2 className="mt-5 text-balance text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[46px]">{h.audiences.title}</h2>
                </Reveal>
                <Reveal delay={120}>
                  <Cta c={h.audiences.button} variant="navy" />
                </Reveal>
              </div>
              <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {c.shared.audiences.map((a, n) => (
                  <Reveal key={a.key + n} delay={(n % 3) * 120}>
                    <Link href={a.href || "/services"} className="group flex h-full flex-col rounded-[1.5rem] bg-white/90 p-6 transition hover:-translate-y-1 hover:bg-white">
                      <div className="flex items-start justify-between">
                        <IconBadge name={a.icon as IconName} tone="navy" />
                        <ArrowCircle tone="lime" />
                      </div>
                      <div className="mt-8 rounded-[1.1rem] bg-mist p-5">
                        <h3 className="text-[19px] font-medium text-navy-900">{a.title}</h3>
                        <p className="mt-2 text-[14.5px] leading-relaxed text-navy-900/70">{a.copy}</p>
                      </div>
                    </Link>
                  </Reveal>
                ))}
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("howItWorks") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Reveal className="h-full">
                <div className="flex h-full flex-col rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-10">
                  <div className="flex items-start justify-between">
                    <Tag tone="dark">{h.howItWorks.tag}</Tag>
                    <Icon name="halo" size={28} className="text-lime-400" />
                  </div>
                  <h2 className="mt-8 text-[34px] font-medium leading-[1.1] sm:text-[44px]">{h.howItWorks.title}</h2>
                  <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/70">{h.howItWorks.lead}</p>
                  <div className="mt-auto pt-10">
                    <Cta c={h.howItWorks.button} />
                  </div>
                </div>
              </Reveal>
              <div className="grid gap-4 sm:grid-cols-2">
                {c.shared.steps.map((s, n) => (
                  <Reveal key={n} delay={n * 120} className={n === 0 ? "sm:col-span-2" : ""}>
                    <div className={`flex h-full flex-col rounded-[1.5rem] p-6 ${n === 0 ? "bg-lime-500" : "bg-white"}`}>
                      <span className={`inline-flex h-11 w-11 items-center justify-center rounded-full font-display text-[15px] font-semibold ${n === 0 ? "bg-navy-900 text-lime-400" : "bg-lime-500 text-navy-900"}`}>
                        {String(n + 1).padStart(2, "0")}
                      </span>
                      <div className={`mt-6 rounded-[1.1rem] p-5 ${n === 0 ? "bg-white/40" : "bg-mist"}`}>
                        <h3 className="text-[18px] font-medium text-navy-900">{s.title}</h3>
                        <p className="mt-2 text-[14.5px] leading-relaxed text-navy-900/70">{s.copy}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </Container>
        </section>
      ) : null}

      {on("plans") ? (
        <section id="plans" className="px-2 sm:px-3">
          <div className="arc-deco overflow-hidden rounded-[1.6rem] bg-navy-900 py-20 sm:rounded-[2rem] sm:py-28">
            <Container>
              <Reveal>
                <SectionHeading tone="dark" tag={h.plans.tag} title={h.plans.title} lead={h.plans.lead} />
              </Reveal>
              <div className="mt-12">
                <PlanCards plans={subs} foundingRemaining={remaining} foundingLimit={FOUNDING_CUSTOMER_LIMIT} text={c.plans.cards} />
              </div>
              <div className="mt-10 flex flex-col items-center gap-4 text-center">
                {h.plans.note ? <p className="max-w-2xl text-[13.5px] text-white/55"><Rich text={h.plans.note} /></p> : null}
                <Cta c={h.plans.button} variant="white" />
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("welfare") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid items-stretch gap-4 lg:grid-cols-2">
              <Reveal className="relative min-h-[420px] overflow-hidden rounded-[1.75rem] bg-navy-800">
                {h.welfare.image ? <Media tall src={h.welfare.image} alt={h.welfare.imageAlt} sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /> : null}
                {h.welfare.caption ? (
                  <div className="absolute bottom-4 start-4 end-4 rounded-[1.2rem] bg-white/90 p-5 backdrop-blur">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-700">{h.welfare.captionLabel}</p>
                    <p className="mt-2 text-[15px] text-navy-900">{h.welfare.caption}</p>
                  </div>
                ) : null}
              </Reveal>
              <Reveal delay={120} className="flex flex-col gap-4">
                <div className="flex-1 rounded-[1.75rem] bg-white p-8 sm:p-10">
                  <Tag>{h.welfare.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{h.welfare.title}</h2>
                  {h.welfare.paragraphs.map((p, n) => (
                    <p key={n} className="mt-5 text-[16px] leading-relaxed text-navy-900/70"><Rich text={p} /></p>
                  ))}
                  <div className="mt-8">
                    <Cta c={h.welfare.button} variant="navy" />
                  </div>
                </div>
                <EmergencyBanner compact />
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("international") ? (
        <section className="px-2 sm:px-3">
          <div className="relative overflow-hidden rounded-[1.6rem] bg-indigo-brand py-20 text-white sm:rounded-[2rem] sm:py-28">
            <Container>
              <div className="grid items-center gap-12 lg:grid-cols-2">
                <Reveal>
                  <Tag tone="dark">{h.international.tag}</Tag>
                  <h2 className="mt-6 text-balance text-[34px] font-medium leading-[1.1] sm:text-[48px]">{h.international.title}</h2>
                  <p className="mt-6 text-[16.5px] leading-relaxed text-white/75"><Rich text={h.international.lead} /></p>
                  <ul className="mt-8 space-y-3">
                    {h.international.points.map((i, n) => (
                      <li key={n} className="flex items-start gap-3 text-[15.5px] text-white/85">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900">
                          <Icon name="tick" size={14} strokeWidth={2.2} />
                        </span>
                        {i}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-8 font-display text-[20px] text-lime-400">{h.international.close}</p>
                  <div className="mt-8">
                    <Cta c={h.international.button} />
                  </div>
                </Reveal>
                <Reveal delay={120} className="relative">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-white/10">
                    {h.international.image ? <Media tall src={h.international.image} alt={h.international.imageAlt} sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" /> : null}
                  </div>
                  {h.international.badgeText ? (
                    <div className="absolute -bottom-6 start-6 end-6 rounded-[1.3rem] bg-white p-5 text-navy-900 shadow-xl sm:start-auto sm:end-[-12px] sm:w-72">
                      <div className="flex items-center gap-3">
                        <IconBadge name="globe" />
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-700">{h.international.badgeLabel}</p>
                          <p className="text-[15px] font-semibold">{h.international.badgeText}</p>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </Reveal>
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("technology") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid items-center gap-16 lg:grid-cols-2">
              <Reveal className="order-2 lg:order-1">
                <PhoneMockups t={c.technology.phones} logo={c.settings.brand.logo} />
              </Reveal>
              <Reveal delay={120} className="order-1 lg:order-2">
                <Tag>{h.technology.tag}</Tag>
                <h2 className="mt-6 text-[34px] font-medium leading-[1.1] text-navy-900 sm:text-[46px]">{h.technology.title}</h2>
                <p className="mt-6 text-[16.5px] leading-relaxed text-navy-900/70"><Rich text={h.technology.lead} /></p>
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {h.technology.features.map((f, n) => (
                    <div key={n} className="flex items-center gap-3 rounded-2xl bg-white p-4">
                      <IconBadge name={f.icon as IconName} />
                      <span className="text-[15px] font-semibold text-navy-900">{f.text}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-8">
                  <Cta c={h.technology.button} variant="navy" />
                </div>
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("trust") ? (
        <section className="px-2 sm:px-3">
          <div className="overflow-hidden rounded-[1.6rem] bg-mist-200/70 py-20 sm:rounded-[2rem] sm:py-28">
            <Container>
              <Reveal>
                <SectionHeading tag={h.trust.tag} title={h.trust.title} lead={h.trust.lead} />
              </Reveal>
              <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {c.shared.trustCommitments.map((t, n) => (
                  <Reveal key={n} delay={(n % 4) * 120}>
                    <div className="flex h-full flex-col rounded-[1.5rem] bg-white p-3">
                      <div className="p-3">
                        <IconBadge name={t.icon as IconName} />
                      </div>
                      <div className="mt-10 flex-1 rounded-[1.1rem] bg-mist p-5">
                        <h3 className="text-[18px] font-medium text-navy-900">{t.title}</h3>
                        <p className="mt-2 text-[14px] leading-relaxed text-navy-900/70">{t.copy}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
              <div className="mt-10 text-center">
                <Cta c={h.trust.button} variant="navy" />
              </div>
            </Container>
          </div>
        </section>
      ) : null}

      {on("coverage") ? (
        <section id="coverage" className="py-20 sm:py-28">
          <Container>
            <div className="arc-deco grid gap-12 overflow-hidden rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-12 lg:grid-cols-[0.9fr_1.1fr] lg:p-16">
              <Reveal>
                <Tag tone="dark">{h.coverage.tag}</Tag>
                <h2 className="mt-6 text-[34px] font-medium leading-[1.1] sm:text-[44px]">{h.coverage.title}</h2>
                <p className="mt-5 text-[16px] leading-relaxed text-white/70"><Rich text={h.coverage.lead} /></p>
              </Reveal>
              <Reveal delay={120}>
                <CoverageChecker text={c.settings.coverage} />
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("faqs") ? (
        <section className="pb-20 sm:pb-28">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <Reveal>
                <Tag>{h.faqs.tag}</Tag>
                <h2 className="mt-6 text-[34px] font-medium leading-[1.1] text-navy-900 sm:text-[44px]">{h.faqs.title}</h2>
                <p className="mt-5 text-[16px] text-navy-900/70"><Rich text={h.faqs.lead} /></p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Cta c={h.faqs.primary} variant="navy" />
                  <Cta c={h.faqs.secondary} variant="lime" icon="chat" />
                </div>
              </Reveal>
              <Reveal delay={120}>
                <Faq items={c.shared.faqs.slice(0, Math.max(1, h.faqs.count || 6))} idPrefix="home-faq" />
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("whatWeDontDo") ? (
        <section id="what-we-dont-do" className="px-2 pb-2 sm:px-3 sm:pb-3">
          <div className="rounded-[1.6rem] bg-indigo-brand py-20 text-white sm:rounded-[2rem] sm:py-28">
            <Container>
              <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
                <Reveal className="self-start lg:sticky lg:top-36">
                  {h.whatWeDontDo.tag ? <Tag tone="dark">{h.whatWeDontDo.tag}</Tag> : null}
                  <h2 className="mt-6 text-balance text-[38px] font-medium leading-[1.06] sm:text-[56px]">{h.whatWeDontDo.title}</h2>
                  {h.whatWeDontDo.lead ? <p className="mt-6 max-w-md text-[16.5px] leading-relaxed text-white/75"><Rich text={h.whatWeDontDo.lead} /></p> : null}
                </Reveal>
                {h.whatWeDontDo.items.length ? (
                  <ul className="divide-y divide-white/15 border-y border-white/15">
                    {h.whatWeDontDo.items.map((item, n) => (
                      <li key={n}>
                        <Reveal delay={(n % 3) * 120} className="flex items-start gap-4 py-6 sm:gap-5">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-lime-400/50 text-lime-400">
                            <Icon name="close" size={18} strokeWidth={2} />
                          </span>
                          <div className="min-w-0 pt-1">
                            <h3 className="text-[20px] font-medium leading-snug">{item.title}</h3>
                            {item.copy ? <p className="mt-1.5 text-[15.5px] leading-relaxed text-white/75"><Rich text={item.copy} /></p> : null}
                          </div>
                        </Reveal>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {h.whatWeDontDo.close || h.whatWeDontDo.button.text ? (
                <Reveal className="mt-14 flex flex-col gap-7 rounded-[1.5rem] bg-white p-6 text-navy-900 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
                  <div className="max-w-2xl">
                    {h.whatWeDontDo.closeLabel ? <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-700">{h.whatWeDontDo.closeLabel}</p> : null}
                    {h.whatWeDontDo.close ? <p className="mt-2 font-display text-[19px] leading-snug sm:text-[21px]"><Rich text={h.whatWeDontDo.close} /></p> : null}
                  </div>
                  <div className="shrink-0">
                    <Cta c={h.whatWeDontDo.button} variant="navy" />
                  </div>
                </Reveal>
              ) : null}
            </Container>
          </div>
        </section>
      ) : null}

      {on("closing") ? (
        <section className="px-2 pb-3 sm:px-3">
          <div className="relative overflow-hidden rounded-[1.6rem] bg-lime-500 px-6 py-20 text-center sm:rounded-[2rem] sm:py-28">
            <Icon name="halo" size={46} className="mx-auto text-navy-900" />
            <h2 className="mx-auto mt-6 max-w-3xl text-balance text-[36px] font-medium leading-[1.08] text-navy-900 sm:text-[56px]">
              {h.closing.line1} <span className="block">{h.closing.line2}</span>
            </h2>
            {h.closing.text ? <p className="mx-auto mt-6 max-w-xl text-[16.5px] text-navy-900/75"><Rich text={h.closing.text} /></p> : null}
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Cta c={h.closing.primary} variant="navy" />
              <Cta c={h.closing.secondary} variant="white" />
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
