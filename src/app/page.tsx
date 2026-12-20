import Image from "next/image";
import Link from "next/link";
import { Hero } from "@/components/Hero";
import { Icon, type IconName } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { PlanCards } from "@/components/PlanCards";
import { CoverageChecker } from "@/components/CoverageChecker";
import { Faq } from "@/components/Faq";
import { PhoneMockups } from "@/components/PhoneMockups";
import { ArrowCircle, Container, CtaButton, EmergencyBanner, IconBadge, SectionHeading, Tag } from "@/components/ui";
import { about, audiences, brand, faqs, intro, international, services, steps, trust, welfare } from "@/lib/content";
import { countFoundingCustomers, getPlans } from "@/lib/db";
import { FOUNDING_CUSTOMER_LIMIT } from "@/lib/pricing";

export const dynamic = "force-dynamic";

const heartMask =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M50 96C20 77 0 57 0 33 0 15 14 3 30 3c10 0 16 5 20 12 4-7 10-12 20-12 16 0 30 12 30 30 0 24-20 44-50 63Z'/%3E%3C/svg%3E\")";

export default async function HomePage() {
  const [plans, founded] = await Promise.all([getPlans(), countFoundingCustomers()]);
  const subs = plans.filter((p) => p.kind === "subscription" && p.active);
  const remaining = Math.max(0, FOUNDING_CUSTOMER_LIMIT - founded);

  return (
    <>
      <Hero />

      {/* Three feature cards — mirrors the reference's second row */}
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-4 md:grid-cols-3">
            <Reveal>
              <Link href="/about" className="group flex h-full flex-col rounded-[1.75rem] bg-white p-6 transition hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_rgba(8,21,64,0.35)]">
                <div className="flex items-start justify-between gap-4">
                  <Tag>Who we are</Tag>
                  <ArrowCircle tone="navy" />
                </div>
                <h2 className="mt-5 text-[22px] font-medium leading-snug text-navy-900">{about.headline}</h2>
                <div className="relative mt-6 aspect-[4/3] flex-1 overflow-hidden rounded-[1.25rem]">
                  <Image src="/images/card-about.jpg" alt="An AngelCheck visitor laughing with an older man over a cup of tea" fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
              </Link>
            </Reveal>

            <Reveal delay={100}>
              <Link href="/plans#founding" className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-lime-500 p-6 transition hover:-translate-y-1">
                <div className="relative mx-auto aspect-square w-[88%]" style={{ maskImage: heartMask, WebkitMaskImage: heartMask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }}>
                  <Image src="/images/card-offer.jpg" alt="Two friends smiling together at home" fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
                <div className="mt-auto pt-6">
                  <Tag tone="lime">Founding customer offer</Tag>
                  <div className="mt-4 flex items-end justify-between gap-4">
                    <h2 className="text-[22px] font-medium leading-snug text-navy-900">Exceptional support. Special introductory prices.</h2>
                    <ArrowCircle tone="white" />
                  </div>
                  <p className="mt-2 text-[13.5px] text-navy-900/75">{remaining > 0 ? `${remaining} of ${FOUNDING_CUSTOMER_LIMIT} founding places remaining.` : "Founding places are now full."}</p>
                </div>
              </Link>
            </Reveal>

            <Reveal delay={200}>
              <Link href="/welfare-checks" className="group flex h-full flex-col rounded-[1.75rem] bg-white p-6 transition hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_rgba(8,21,64,0.35)]">
                <div className="flex items-start justify-between gap-4">
                  <Tag>Welfare checks</Tag>
                  <ArrowCircle tone="navy" />
                </div>
                <h2 className="mt-5 text-[22px] font-medium leading-snug text-navy-900">{welfare.headline}</h2>
                <div className="relative mt-6 aspect-[4/3] flex-1 overflow-hidden rounded-[1.25rem]">
                  <Image src="/images/card-welfare.jpg" alt="A friendly visitor at a front door" fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
              </Link>
            </Reveal>
          </div>
        </Container>
      </section>

      {/* Story — navy */}
      <section className="px-2 sm:px-3">
        <div className="arc-deco overflow-hidden rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem] sm:py-28">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-20">
              <Reveal>
                <Tag tone="dark">Why AngelCheck</Tag>
                <h2 className="mt-6 text-balance text-[34px] font-medium leading-[1.1] sm:text-[48px]">{intro.headline}</h2>
                <p className="mt-6 text-[15px] font-semibold uppercase tracking-[0.12em] text-lime-400">{brand.strap}</p>
              </Reveal>
              <Reveal delay={120} className="space-y-5 text-[16.5px] leading-relaxed text-white/75">
                {intro.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                <p className="font-display text-[21px] leading-snug text-white">{intro.close}</p>
                <div className="pt-3">
                  <CtaButton href="/how-it-works">Let’s Get Started</CtaButton>
                </div>
              </Reveal>
            </div>

            {/* stat chips in the style of the reference details sheet */}
            <div className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-[1.4rem] bg-white/10 lg:grid-cols-4">
              {[
                { v: "8", u: "", l: "Planned West Midlands areas" },
                { v: "6", u: "", l: "Ways we can support" },
                { v: "50", u: "", l: "Founding customer places" },
                { v: "£0", u: "", l: "App fee for normal visit reports" },
              ].map((s) => (
                <div key={s.l} className="bg-navy-900 p-6 sm:p-8">
                  <span className="inline-flex rounded-xl bg-white px-3 py-1.5 font-display text-[26px] font-semibold text-navy-900">
                    <span className="text-lime-600">{s.v}</span>
                  </span>
                  <p className="mt-4 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/60">{s.l}</p>
                </div>
              ))}
            </div>
          </Container>
        </div>
      </section>

      {/* Services — like the reference "We champion…" section */}
      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeading tag="Services" title={<>Whatever the distance. Whatever the circumstances.<br className="hidden sm:block" /> We’re here to help.</>} lead="Our flexible services are designed around individual needs, whether you require a single welfare visit, regular companionship or ongoing family reassurance." />
          </Reveal>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s, n) => (
              <Reveal key={s.slug} delay={(n % 3) * 120}>
                <Link href={s.href} className="group relative block aspect-[4/5] overflow-hidden rounded-[1.6rem] bg-navy-800">
                  <Image src={s.image} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/20 to-transparent" />
                  <span className="absolute left-5 top-5">
                    <IconBadge name={s.icon as IconName} />
                  </span>
                  <span className="absolute right-5 top-5 rounded-full bg-white/85 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-navy-900 backdrop-blur">{s.tag}</span>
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

      {/* Who we support — lime */}
      <section className="px-2 sm:px-3">
        <div className="overflow-hidden rounded-[1.6rem] bg-lime-500 py-20 sm:rounded-[2rem] sm:py-28">
          <Container>
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <Reveal className="max-w-2xl">
                <Tag tone="lime">Who we support</Tag>
                <h2 className="mt-5 text-balance text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[46px]">Because someone you love matters.</h2>
              </Reveal>
              <Reveal delay={100}>
                <CtaButton href="/services" variant="navy">Explore Our Services</CtaButton>
              </Reveal>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {audiences.map((a, n) => (
                <Reveal key={a.key} delay={(n % 3) * 120}>
                  <Link href={a.href} className="group flex h-full flex-col rounded-[1.5rem] bg-white/90 p-6 transition hover:-translate-y-1 hover:bg-white">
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

      {/* How it works — reference detail-cards layout */}
      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <Reveal className="h-full">
              <div className="flex h-full flex-col rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-10">
                <div className="flex items-start justify-between">
                  <Tag tone="dark">How it works</Tag>
                  <Icon name="halo" size={28} className="text-lime-400" />
                </div>
                <h2 className="mt-8 text-[34px] font-medium leading-[1.1] sm:text-[44px]">Reassurance made simple.</h2>
                <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/70">Five clear steps, from your first conversation to ongoing peace of mind.</p>
                <div className="mt-auto pt-10">
                  <CtaButton href="/arrange-a-visit">Let’s Get Started</CtaButton>
                </div>
              </div>
            </Reveal>
            <div className="grid gap-4 sm:grid-cols-2">
              {steps.map((s, n) => (
                <Reveal key={s.title} delay={n * 120} className={n === 0 ? "sm:col-span-2" : ""}>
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

      {/* Plans — navy */}
      <section id="plans" className="px-2 sm:px-3">
        <div className="arc-deco overflow-hidden rounded-[1.6rem] bg-navy-900 py-20 sm:rounded-[2rem] sm:py-28">
          <Container>
            <Reveal>
              <SectionHeading tone="dark" tag="Plans & pricing" title="Peace of mind. Without unnecessary complexity." lead="Whether you need occasional support or regular visits, AngelCheck offers flexible plans designed around your circumstances. Billed every four weeks — 13 billing periods a year." />
            </Reveal>
            <div className="mt-12">
              <PlanCards plans={subs} foundingRemaining={remaining} />
            </div>
            <div className="mt-10 flex flex-col items-center gap-4 text-center">
              <p className="max-w-2xl text-[13.5px] text-white/55">All rates are provisional customer-facing prices including applicable VAT. We confirm suitability and availability before any payment is taken.</p>
              <CtaButton href="/plans" variant="white">See All Plans & One-off Visits</CtaButton>
            </div>
          </Container>
        </div>
      </section>

      {/* Welfare — split */}
      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid items-stretch gap-4 lg:grid-cols-2">
            <Reveal className="relative min-h-[420px] overflow-hidden rounded-[1.75rem]">
              <Image src="/images/service-welfare.jpg" alt="An AngelCheck visitor waiting respectfully at a front door" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
              <div className="absolute bottom-4 left-4 right-4 rounded-[1.2rem] bg-white/90 p-5 backdrop-blur">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-700">When might you need us?</p>
                <p className="mt-2 text-[15px] text-navy-900">{welfare.when[0]}</p>
              </div>
            </Reveal>
            <Reveal delay={120} className="flex flex-col gap-4">
              <div className="flex-1 rounded-[1.75rem] bg-white p-8 sm:p-10">
                <Tag>One-off welfare checks</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{welfare.headline}</h2>
                <p className="mt-5 text-[16px] leading-relaxed text-navy-900/70">{welfare.lead}</p>
                <p className="mt-4 text-[16px] leading-relaxed text-navy-900/70">{welfare.body}</p>
                <div className="mt-8">
                  <CtaButton href="/welfare-checks#request" variant="navy">Request a Welfare Check</CtaButton>
                </div>
              </div>
              <EmergencyBanner compact />
            </Reveal>
          </div>
        </Container>
      </section>

      {/* International — indigo (logo blue) */}
      <section className="px-2 sm:px-3">
        <div className="relative overflow-hidden rounded-[1.6rem] bg-indigo-brand py-20 text-white sm:rounded-[2rem] sm:py-28">
          <Container>
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <Reveal>
                <Tag tone="dark">International families</Tag>
                <h2 className="mt-6 text-balance text-[34px] font-medium leading-[1.1] sm:text-[48px]">{international.headline}</h2>
                <p className="mt-6 text-[16.5px] leading-relaxed text-white/75">{international.lead}</p>
                <ul className="mt-8 space-y-3">
                  {international.includes.map((i) => (
                    <li key={i} className="flex items-start gap-3 text-[15.5px] text-white/85">
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900">
                        <Icon name="tick" size={14} strokeWidth={2.2} />
                      </span>
                      {i}
                    </li>
                  ))}
                </ul>
                <p className="mt-8 font-display text-[20px] text-lime-400">{international.close}</p>
                <div className="mt-8">
                  <CtaButton href="/international-families">Explore International Plans</CtaButton>
                </div>
              </Reveal>
              <Reveal delay={120} className="relative">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem]">
                  <Image src="/images/service-international.jpg" alt="A young woman video-calling her family from abroad" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
                </div>
                <div className="absolute -bottom-6 left-6 right-6 rounded-[1.3rem] bg-white p-5 text-navy-900 shadow-xl sm:left-auto sm:right-[-12px] sm:w-72">
                  <div className="flex items-center gap-3">
                    <IconBadge name="globe" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-700">Across time zones</p>
                      <p className="text-[15px] font-semibold">Authorised visit summaries</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>
          </Container>
        </div>
      </section>

      {/* Technology */}
      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid items-center gap-16 lg:grid-cols-2">
            <Reveal className="order-2 lg:order-1">
              <PhoneMockups />
            </Reveal>
            <Reveal delay={100} className="order-1 lg:order-2">
              <Tag>AngelCheck Connect</Tag>
              <h2 className="mt-6 text-[34px] font-medium leading-[1.1] text-navy-900 sm:text-[46px]">Human compassion. Intelligent technology.</h2>
              <p className="mt-6 text-[16.5px] leading-relaxed text-navy-900/70">We believe technology should bring families closer together, not replace the human relationships that matter most.</p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {[
                  { i: "bell", t: "Visit notifications" },
                  { i: "heartCheck", t: "Approved summaries" },
                  { i: "lockHeart", t: "Permission-based access" },
                  { i: "chat", t: "Customer support" },
                ].map((f) => (
                  <div key={f.t} className="flex items-center gap-3 rounded-2xl bg-white p-4">
                    <IconBadge name={f.i as IconName} />
                    <span className="text-[15px] font-semibold text-navy-900">{f.t}</span>
                  </div>
                ))}
              </div>
              <div className="mt-8">
                <CtaButton href="/technology" variant="navy">Ask About AngelCheck Connect</CtaButton>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      {/* Trust — reference detail cards */}
      <section className="px-2 sm:px-3">
        <div className="overflow-hidden rounded-[1.6rem] bg-mist-200/70 py-20 sm:rounded-[2rem] sm:py-28">
          <Container>
            <Reveal>
              <SectionHeading tag="Trust & safeguarding" title={trust.headline} lead="Our people are at the heart of AngelCheck. Appropriately vetted, trained and competency-assessed before lone deployment." />
            </Reveal>
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {trust.commitments.map((c, n) => (
                <Reveal key={c.title} delay={(n % 4) * 120}>
                  <div className="flex h-full flex-col rounded-[1.5rem] bg-white p-3">
                    <div className="p-3">
                      <IconBadge name={c.icon as IconName} />
                    </div>
                    <div className="mt-10 flex-1 rounded-[1.1rem] bg-mist p-5">
                      <h3 className="text-[18px] font-medium text-navy-900">{c.title}</h3>
                      <p className="mt-2 text-[14px] leading-relaxed text-navy-900/70">{c.copy}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
            <div className="mt-10 text-center">
              <CtaButton href="/trust-and-safeguarding" variant="navy">How We Keep People Safe</CtaButton>
            </div>
          </Container>
        </div>
      </section>

      {/* Coverage — navy */}
      <section id="coverage" className="py-20 sm:py-28">
        <Container>
          <div className="arc-deco grid gap-12 overflow-hidden rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-12 lg:grid-cols-[0.9fr_1.1fr] lg:p-16">
            <Reveal>
              <Tag tone="dark">Coverage</Tag>
              <h2 className="mt-6 text-[34px] font-medium leading-[1.1] sm:text-[44px]">Starting locally. Thinking nationally.</h2>
              <p className="mt-5 text-[16px] leading-relaxed text-white/70">Proposed coverage across selected West Midlands areas, subject to phased staffing and actual coverage. Check your postcode to see where we’re planning to be.</p>
            </Reveal>
            <Reveal delay={100}>
              <CoverageChecker />
            </Reveal>
          </div>
        </Container>
      </section>

      {/* FAQ preview */}
      <section className="pb-20 sm:pb-28">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal>
              <Tag>FAQs</Tag>
              <h2 className="mt-6 text-[34px] font-medium leading-[1.1] text-navy-900 sm:text-[44px]">Questions families often ask.</h2>
              <p className="mt-5 text-[16px] text-navy-900/70">Can’t find what you’re looking for? Our team is happy to help.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <CtaButton href="/faqs" variant="navy">All FAQs</CtaButton>
                <CtaButton href="/contact" variant="lime" icon="chat">Contact Us</CtaButton>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <Faq items={faqs.slice(0, 6)} idPrefix="home-faq" />
            </Reveal>
          </div>
        </Container>
      </section>

      {/* Final CTA — lime */}
      <section className="px-2 pb-3 sm:px-3">
        <div className="relative overflow-hidden rounded-[1.6rem] bg-lime-500 px-6 py-20 text-center sm:rounded-[2rem] sm:py-28">
          <Icon name="halo" size={46} className="mx-auto text-navy-900" />
          <h2 className="mx-auto mt-6 max-w-3xl text-balance text-[36px] font-medium leading-[1.08] text-navy-900 sm:text-[56px]">
            {brand.heroLine1} <span className="block">{brand.heroLine2}</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-[16.5px] text-navy-900/75">{brand.positioning.join(" ")}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <CtaButton href="/arrange-a-visit" variant="navy">Arrange a Visit</CtaButton>
            <CtaButton href="/organisations#partner" variant="white">Discuss a Partnership</CtaButton>
          </div>
        </div>
      </section>
    </>
  );
}
