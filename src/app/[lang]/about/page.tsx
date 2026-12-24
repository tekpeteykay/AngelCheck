import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Icon } from "@/components/Icon";
import { ScopeNote } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("about");
}

export default async function AboutPage() {
  const cms = await getCms();
  const { c } = cms;
  const a = c.about;
  const on = (s: string) => !cms.hidden[`about.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={a.hero.tag} title={a.hero.title} lead={<Rich text={a.hero.lead} />} image={a.hero.image} imageAlt={a.hero.imageAlt}>
          <Cta c={a.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("story") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
              <Reveal>
                <Tag>{a.story.tag}</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{a.story.title}</h2>
                {a.story.status ? <p className="mt-6 rounded-2xl bg-lime-300/50 px-5 py-4 text-[14.5px] text-navy-900"><Rich text={a.story.status} /></p> : null}
              </Reveal>
              <Reveal delay={120} className="space-y-5 text-[17px] leading-relaxed text-navy-900/75">
                {a.story.paragraphs.map((p, n) => (
                  <p key={n}><Rich text={p} /></p>
                ))}
              </Reveal>
            </div>
          </Container>
        </section>
      ) : null}

      {on("vision") || on("mission") ? (
        <section className="px-2 sm:px-3">
          <div className="grid gap-3 lg:grid-cols-2">
            {on("vision") ? (
              <Reveal className="rounded-[1.6rem] bg-navy-900 p-8 text-white sm:rounded-[2rem] sm:p-14">
                <div className="flex items-center justify-between">
                  <Tag tone="dark">{a.vision.tag}</Tag>
                  <Icon name="halo" size={30} className="text-lime-400" />
                </div>
                <p className="mt-10 font-display text-[26px] leading-snug sm:text-[32px]">{a.vision.text}</p>
              </Reveal>
            ) : null}
            {on("mission") ? (
              <Reveal delay={120} className="rounded-[1.6rem] bg-lime-500 p-8 text-navy-900 sm:rounded-[2rem] sm:p-14">
                <div className="flex items-center justify-between">
                  <Tag tone="lime">{a.mission.tag}</Tag>
                  <Icon name="heartCheck" size={30} />
                </div>
                <p className="mt-10 font-display text-[26px] leading-snug sm:text-[32px]">{a.mission.text}</p>
              </Reveal>
            ) : null}
          </div>
        </section>
      ) : null}

      {on("values") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <Reveal className="text-center">
              <Tag>{a.values.tag}</Tag>
              <h2 className="mx-auto mt-6 max-w-2xl text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[44px]">{a.values.title}</h2>
            </Reveal>
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {c.shared.values.map((v, n) => (
                <Reveal key={n} delay={(n % 4) * 120}>
                  <div className={`flex h-full flex-col rounded-[1.5rem] p-6 ${n === 0 ? "bg-navy-800 text-white" : "bg-white"}`}>
                    <span className={`font-display text-[14px] font-semibold ${n === 0 ? "text-lime-400" : "text-lime-600"}`}>{String(n + 1).padStart(2, "0")}</span>
                    <h3 className={`mt-10 text-[22px] font-medium ${n === 0 ? "" : "text-navy-900"}`}>{v.title}</h3>
                    <p className={`mt-2 text-[15px] ${n === 0 ? "text-white/70" : "text-navy-900/65"}`}>{v.copy}</p>
                  </div>
                </Reveal>
              ))}
              {a.values.image ? (
                <Reveal delay={360}>
                  <div className="relative h-full min-h-[200px] overflow-hidden rounded-[1.5rem]">
                    <Media src={a.values.image} alt={a.values.imageAlt} sizes="25vw" className="object-cover" />
                  </div>
                </Reveal>
              ) : null}
            </div>
            {on("scope") ? (
              <div className="mt-12">
                <ScopeNote />
              </div>
            ) : null}
          </Container>
        </section>
      ) : null}

      {on("closing") ? (
        <section className="px-2 pb-3 sm:px-3">
          <div className="arc-deco rounded-[1.6rem] bg-indigo-brand px-6 py-20 text-center text-white sm:rounded-[2rem]">
            <p className="mx-auto max-w-3xl font-display text-[28px] leading-snug sm:text-[40px]">{a.closing.text}</p>
            {a.closing.small ? <p className="mt-4 text-lime-400">{a.closing.small}</p> : null}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Cta c={a.closing.primary} />
              <Cta c={a.closing.secondary} variant="ghost" />
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
