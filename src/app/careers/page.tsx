import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { CareersForm } from "@/components/forms/CareersForm";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/cms";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("careers");
}

export default async function CareersPage() {
  const cms = await getCms();
  const { c } = cms;
  const k = c.careers;
  const email = c.settings.contact.careersEmail;
  const on = (s: string) => !cms.hidden[`careers.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={k.hero.tag} title={k.hero.title} lead={<Rich text={k.hero.lead} />} image={k.hero.image} imageAlt={k.hero.imageAlt}>
          <Cta c={k.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      <section className="py-20 sm:py-28">
        <Container>
          <div className="grid gap-4 lg:grid-cols-3">
            {on("pay") ? (
              <Reveal className="rounded-[1.75rem] bg-lime-500 p-8 lg:row-span-2">
                <Tag tone="lime">{k.pay.tag}</Tag>
                <p className="mt-8 font-display text-[64px] font-semibold leading-none text-navy-900">{k.pay.amount}</p>
                <p className="mt-2 text-navy-900/75">{k.pay.unit}</p>
                <p className="mt-6 text-[15px] leading-relaxed text-navy-900/80"><Rich text={k.pay.text} /></p>
              </Reveal>
            ) : null}
            {on("offer") ? (
              <Reveal delay={120} className="rounded-[1.75rem] bg-white p-8 lg:col-span-2">
                <Tag>{k.offer.tag}</Tag>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {k.offer.items.map((b, n) => (
                    <li key={n} className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3.5 text-[15px] text-navy-900">
                      <Icon name="sprout" size={20} className="shrink-0 text-lime-600" /> {b}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ) : null}
            {on("seek") ? (
              <Reveal delay={240} className="rounded-[1.75rem] bg-navy-800 p-8 text-white lg:col-span-2">
                <Tag tone="dark">{k.seek.tag}</Tag>
                <div className="mt-6 flex flex-wrap gap-2">
                  {k.seek.items.map((s, n) => (
                    <span key={n} className="rounded-full bg-white/10 px-4 py-2 text-[14.5px]">{s}</span>
                  ))}
                </div>
                <p className="mt-5 text-[14.5px] text-white/65"><Rich text={k.seek.note} /></p>
              </Reveal>
            ) : null}
          </div>
          {on("training") ? (
            <div className="mt-4 rounded-[1.75rem] bg-white p-8">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-700">{k.training.title}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {c.shared.training.map((t, n) => (
                  <span key={n} className="rounded-full border border-navy-800/12 px-4 py-2 text-[14px] text-navy-900">{t}</span>
                ))}
              </div>
            </div>
          ) : null}
        </Container>
      </section>

      {on("apply") ? (
        <section id="apply" className="scroll-mt-24 px-2 pb-3 sm:px-3">
          <div className="rounded-[1.6rem] bg-mist-200/70 py-20 sm:rounded-[2rem] sm:py-24">
            <Container>
              <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <Tag>{k.apply.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{k.apply.title}</h2>
                  <p className="mt-5 text-navy-900/70"><Rich text={k.apply.text} /></p>
                  {email ? <p className="mt-6 text-[14.5px] text-navy-900/70">{k.apply.emailPrompt} <a className="font-semibold text-navy-800 underline" href={`mailto:${email}`}>{email}</a></p> : null}
                </div>
                <div className="rounded-[1.75rem] bg-white p-6 sm:p-10">
                  <CareersForm />
                </div>
              </div>
            </Container>
          </div>
        </section>
      ) : null}
    </>
  );
}
