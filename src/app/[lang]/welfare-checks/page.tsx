import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { WelfareForm } from "@/components/forms/WelfareForm";
import { Icon } from "@/components/Icon";
import { EmergencyBanner } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta, sitePlans, getT } from "@/lib/i18n/site";
import { gbp } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("welfare");
}

export default async function WelfarePage() {
  const [cms, plans] = await Promise.all([getCms(), sitePlans()]);
  const t = await getT();
  const w = cms.c.welfare;
  const on = (s: string) => !cms.hidden[`welfare.${s}`];
  const welfarePlans = plans.filter((p) => p.id.startsWith("welfare") && p.active);
  return (
    <>
      {on("hero") ? (
        <PageHero tag={w.hero.tag} title={w.hero.title} lead={<Rich text={w.hero.lead} />} image={w.hero.image} imageAlt={w.hero.imageAlt}>
          <Cta c={w.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("emergency") ? (
        <section className="pt-16">
          <Container>
            <EmergencyBanner />
          </Container>
        </section>
      ) : null}

      {on("when") || on("during") || on("prices") ? (
        <section className="py-16 sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-2">
              {on("when") ? (
                <Reveal>
                  <Tag>{w.when.tag}</Tag>
                  <p className="mt-6 text-[17px] leading-relaxed text-navy-900/75"><Rich text={w.when.text} /></p>
                  <ul className="mt-8 space-y-3">
                    {w.when.points.map((x, n) => (
                      <li key={n} className="flex items-start gap-3 rounded-[1.1rem] bg-white px-5 py-4 text-[15.5px] text-navy-900">
                        <Icon name="doorbell" size={20} className="mt-0.5 shrink-0 text-lime-600" /> {x}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ) : <div />}
              <Reveal delay={120}>
                {on("during") ? (
                  <div className="rounded-[1.75rem] bg-navy-800 p-8 text-white sm:p-10">
                    <Tag tone="dark">{w.during.tag}</Tag>
                    {w.during.paragraphs.map((p, n) => (
                      <p key={n} className="mt-6 text-[16px] leading-relaxed text-white/80"><Rich text={p} /></p>
                    ))}
                  </div>
                ) : null}
                {on("prices") ? (
                  <div className="mt-4 rounded-[1.75rem] bg-lime-500 p-8">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-900/70">{w.prices.label}</p>
                    <ul className="mt-4 divide-y divide-navy-900/10">
                      {welfarePlans.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                          <span className="font-medium text-navy-900">{p.name}</span>
                          <span className="font-display text-[20px] font-semibold text-navy-900">
                            {gbp(p.introPence ?? p.standardPence)}
                            {p.introPence ? <span className="ms-2 text-[12px] font-normal text-navy-900/70">{t("Standard {price}", { price: gbp(p.standardPence) })}</span> : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-[13px] text-navy-900/70"><Rich text={w.prices.note} /></p>
                  </div>
                ) : null}
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("request") ? (
        <section id="request" className="scroll-mt-24 px-2 pb-3 sm:px-3">
          <div className="rounded-[1.6rem] bg-mist-200/70 py-16 sm:rounded-[2rem] sm:py-24">
            <Container>
              <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
                <div>
                  <Tag>{w.request.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{w.request.title}</h2>
                  <p className="mt-5 text-[16px] leading-relaxed text-navy-900/70"><Rich text={w.request.text} /></p>
                  {w.request.image ? (
                    <div className="relative mt-8 hidden aspect-[4/5] overflow-hidden rounded-[1.5rem] lg:block">
                      <Media tall src={w.request.image} alt={w.request.imageAlt} sizes="30vw" className="object-cover" />
                    </div>
                  ) : null}
                </div>
                <div className="rounded-[1.75rem] bg-white/70 p-6 sm:p-10">
                  <div className="mb-8"><EmergencyBanner compact /></div>
                  <WelfareForm />
                </div>
              </div>
            </Container>
          </div>
        </section>
      ) : null}
    </>
  );
}
