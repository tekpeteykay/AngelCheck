import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Faq } from "@/components/Faq";
import { EmergencyBanner } from "@/components/Notices";
import { Rich, plain } from "@/components/Rich";
import { Container, Cta } from "@/components/ui";
import { getCms, pageMeta, getT } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("faqs");
}

export default async function FaqPage() {
  const cms = await getCms();
  const { c } = cms;
  const t = await getT();
  const f = c.faqs;
  const on = (s: string) => !cms.hidden[`faqs.${s}`];
  const items = c.shared.faqs.filter((x) => x.q);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: plain(x.a) } })),
  };
  return (
    <>
      {on("hero") ? (
        <PageHero tag={f.hero.tag} title={f.hero.title} lead={<Rich text={f.hero.lead} />}>
          <Cta c={f.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}
      <section className="py-16 sm:py-24">
        <Container className="max-w-4xl">
          <h2 className="sr-only">{t("Questions and answers")}</h2>
          <Faq items={items} />
          {on("emergency") ? (
            <div className="mt-12">
              <EmergencyBanner compact />
            </div>
          ) : null}
        </Container>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
