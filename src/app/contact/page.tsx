import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { CoverageChecker } from "@/components/CoverageChecker";
import { Icon } from "@/components/Icon";
import { Container, EmergencyBanner, Tag } from "@/components/ui";
import { contacts } from "@/lib/content";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Your peace of mind starts with a conversation. Contact AngelCheck about wellbeing visits, welfare checks, partnerships or careers.",
};

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const sp = await searchParams;
  const area = typeof sp.area === "string" ? sp.area.slice(0, 40) : "";
  const service = typeof sp.service === "string" ? sp.service : undefined;
  return (
    <>
      <PageHero tag="Contact us" title="Your peace of mind starts with a conversation." lead="Whether you are arranging support for yourself, a loved one or an organisation, tell us what you need and our team will help you explore appropriate support." />

      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
            <aside className="space-y-4">
              <div className="rounded-[1.5rem] bg-white p-6">
                <Tag>Get in touch</Tag>
                <ul className="mt-5 space-y-4">
                  {contacts.map((c) => (
                    <li key={c.email} className="flex items-start gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="mail" size={18} /></span>
                      <span>
                        <span className="block text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-700/70">{c.label}</span>
                        <a href={`mailto:${c.email}`} className="text-[15.5px] font-semibold text-navy-900 hover:underline">{c.email}</a>
                      </span>
                    </li>
                  ))}
                  <li className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-800 text-lime-400"><Icon name="phone" size={18} /></span>
                    <span>
                      <span className="block text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-700/70">Phone · office · hours</span>
                      <span className="text-[15px] text-navy-900/70">To be confirmed before launch.</span>
                    </span>
                  </li>
                </ul>
              </div>
              <div className="rounded-[1.5rem] bg-navy-800 p-6 text-white">
                <p className="font-display text-[19px]">Separate pathways</p>
                <ul className="mt-4 space-y-2 text-[15px]">
                  <li><Link href="/welfare-checks#request" className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 hover:bg-white/10">Request a Welfare Check <Icon name="arrowUpRight" size={16} className="text-lime-400" /></Link></li>
                  <li><Link href="/organisations#partner" className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 hover:bg-white/10">Discuss a Partnership <Icon name="arrowUpRight" size={16} className="text-lime-400" /></Link></li>
                  <li><Link href="/careers#apply" className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 hover:bg-white/10">Careers <Icon name="arrowUpRight" size={16} className="text-lime-400" /></Link></li>
                </ul>
              </div>
              <EmergencyBanner compact />
            </aside>
            <div id="enquiry" className="scroll-mt-24 rounded-[1.75rem] bg-white p-6 sm:p-10">
              <h2 className="text-[28px] font-medium text-navy-900">Initial enquiry</h2>
              <p className="mt-2 text-[15px] text-navy-900/65">We’ll acknowledge your enquiry straight away and be in touch as soon as we can.</p>
              <div className="mt-8">
                <EnquiryForm defaultArea={area} defaultService={service} />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="coverage" className="scroll-mt-24 px-2 pb-3 sm:px-3">
        <div className="arc-deco rounded-[1.6rem] bg-navy-900 py-20 text-white sm:rounded-[2rem]">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <Tag tone="dark">Coverage</Tag>
                <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[42px]">Starting locally. Thinking nationally.</h2>
                <p className="mt-5 text-white/70">Proposed coverage: Dudley, Stourbridge, Halesowen, Birmingham, Sandwell, Wolverhampton, Walsall and Solihull, subject to phased staffing and actual coverage.</p>
              </div>
              <CoverageChecker initial={area} />
            </div>
          </Container>
        </div>
      </section>
    </>
  );
}
