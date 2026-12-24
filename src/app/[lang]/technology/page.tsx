import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PhoneMockups } from "@/components/PhoneMockups";
import { InterestForm } from "@/components/forms/InterestForm";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("technology");
}

export default async function TechnologyPage() {
  const cms = await getCms();
  const t = cms.c.technology;
  const on = (s: string) => !cms.hidden[`technology.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={t.hero.tag} title={t.hero.title} lead={<Rich text={t.hero.lead} />}>
          <Cta c={t.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("intro") || on("phones") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid items-center gap-16 lg:grid-cols-2">
              {on("intro") ? (
                <Reveal>
                  <Tag>{t.intro.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{t.intro.title}</h2>
                  <p className="mt-6 text-[16.5px] leading-relaxed text-navy-900/70"><Rich text={t.intro.text} /></p>
                </Reveal>
              ) : <div />}
              {on("phones") ? (
                <Reveal delay={120} className="pb-6">
                  <PhoneMockups t={t.phones} logo={cms.c.settings.brand.logo} />
                </Reveal>
              ) : null}
            </div>
          </Container>
        </section>
      ) : null}

      {on("apps") ? (
        <section className="px-2 sm:px-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <Reveal className="rounded-[1.6rem] bg-lime-500 p-8 sm:rounded-[2rem] sm:p-12">
              <Tag tone="lime">{t.apps.familyTag}</Tag>
              <ul className="mt-8 space-y-3">
                {t.apps.family.map((f, n) => (
                  <li key={n} className="flex items-start gap-3 rounded-2xl bg-white/50 px-4 py-3.5 text-[15.5px] text-navy-900">
                    <Icon name="heartCheck" size={20} className="mt-0.5 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120} className="rounded-[1.6rem] bg-navy-900 p-8 text-white sm:rounded-[2rem] sm:p-12">
              <Tag tone="dark">{t.apps.staffTag}</Tag>
              <ul className="mt-8 space-y-3">
                {t.apps.staff.map((f, n) => (
                  <li key={n} className="flex items-start gap-3 rounded-2xl bg-white/[0.07] px-4 py-3.5 text-[15.5px]">
                    <Icon name="pinCheck" size={20} className="mt-0.5 shrink-0 text-lime-400" /> {f}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>
      ) : null}

      {on("privacy") || on("connect") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-4 lg:grid-cols-2">
              {on("privacy") ? (
                <Reveal className="rounded-[1.75rem] bg-white p-8 sm:p-10">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-lime-400"><Icon name="lockHeart" size={26} /></span>
                  <h2 className="mt-8 text-[28px] font-medium text-navy-900 sm:text-[34px]">{t.privacy.title}</h2>
                  <p className="mt-4 text-[16px] leading-relaxed text-navy-900/70"><Rich text={t.privacy.text} /></p>
                </Reveal>
              ) : null}
              {on("connect") ? (
                <Reveal delay={120} id="connect" className="scroll-mt-28 rounded-[1.75rem] bg-indigo-brand p-8 text-white sm:p-10">
                  <h2 className="text-[28px] font-medium sm:text-[34px]">{t.connect.title}</h2>
                  <p className="mt-3 text-[15.5px] text-white/70"><Rich text={t.connect.text} /></p>
                  <div className="mt-6">
                    <InterestForm kind="connect-interest" cta={t.connect.button} />
                  </div>
                </Reveal>
              ) : null}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  );
}
