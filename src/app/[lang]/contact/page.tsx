import type { Metadata } from "next";
import Link from "@/components/Link";
import { PageHero } from "@/components/PageHero";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { CoverageChecker } from "@/components/CoverageChecker";
import { Icon } from "@/components/Icon";
import { EmergencyBanner } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { Container, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("contact");
}

export default async function ContactPage({ searchParams }: PageProps<"/[lang]/contact">) {
  const sp = await searchParams;
  const area = typeof sp.area === "string" ? sp.area.slice(0, 40) : "";
  const service = typeof sp.service === "string" ? sp.service : undefined;
  const cms = await getCms();
  const { c } = cms;
  const k = c.contact;
  const contact = c.settings.contact;
  const on = (s: string) => !cms.hidden[`contact.${s}`];
  return (
    <>
      {on("hero") ? <PageHero tag={k.hero.tag} title={k.hero.title} lead={<Rich text={k.hero.lead} />} /> : <div className="h-28" />}

      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
            <aside className="space-y-4">
              {on("details") ? (
                <div className="rounded-[1.5rem] bg-white p-6">
                  <Tag>{k.details.tag}</Tag>
                  <ul className="mt-5 space-y-4">
                    {contact.emails.filter((x) => x.email).map((x) => (
                      <li key={x.email + x.label} className="flex items-start gap-3">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="mail" size={18} /></span>
                        <span>
                          <span className="block text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-700/70">{x.label}</span>
                          <a href={`mailto:${x.email}`} className="text-[15.5px] font-semibold text-navy-900 hover:underline">{x.email}</a>
                        </span>
                      </li>
                    ))}
                    {contact.phoneText ? (
                      <li className="flex items-start gap-3">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-800 text-lime-400"><Icon name="phone" size={18} /></span>
                        <span>
                          <span className="block text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-700/70">{contact.phoneLabel}</span>
                          <span className="text-[15px] text-navy-900/70"><Rich text={contact.phoneText} /></span>
                        </span>
                      </li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
              {on("pathways") ? (
                <div className="rounded-[1.5rem] bg-navy-800 p-6 text-white">
                  <p className="font-display text-[19px]">{k.pathways.title}</p>
                  <ul className="mt-4 space-y-2 text-[15px]">
                    {k.pathways.links.filter((l) => l.text).map((l, n) => (
                      <li key={n}><Link href={l.href || "/"} className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 hover:bg-white/10">{l.text} <Icon name="arrowUpRight" size={16} className="text-lime-400" /></Link></li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <EmergencyBanner compact />
            </aside>
            <div id="enquiry" className="scroll-mt-24 rounded-[1.75rem] bg-white p-6 sm:p-10">
              <h2 className="text-[28px] font-medium text-navy-900">{k.form.title}</h2>
              <p className="mt-2 text-[15px] text-navy-900/65"><Rich text={k.form.text} /></p>
              <div className="mt-8">
                <EnquiryForm defaultArea={area} defaultService={service} />
              </div>
            </div>
          </div>
        </Container>
      </section>

      {on("coverage") ? (
        <section id="coverage" className="scroll-mt-24 px-2 pb-3 sm:px-3">
          <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem]">
            <Container>
              <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <Tag tone="dark">{k.coverage.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[42px]">{k.coverage.title}</h2>
                  <p className="mt-5 text-white/70"><Rich text={k.coverage.text} /></p>
                </div>
                <CoverageChecker initial={area} text={c.settings.coverage} />
              </div>
            </Container>
          </div>
        </section>
      ) : null}
    </>
  );
}
