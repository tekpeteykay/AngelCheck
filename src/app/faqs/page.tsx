import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Faq } from "@/components/Faq";
import { Container, CtaButton, EmergencyBanner } from "@/components/ui";
import { faqs } from "@/lib/content";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers about AngelCheck wellbeing visits, welfare checks, staff vetting, coverage, subscriptions and AngelCheck Connect.",
};

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <>
      <PageHero tag="FAQs" title="Frequently asked questions." lead="Everything you might want to know before arranging support with AngelCheck.">
        <CtaButton href="/contact">Ask Us Something Else</CtaButton>
      </PageHero>
      <section className="py-16 sm:py-24">
        <Container className="max-w-4xl">
          <Faq items={faqs} />
          <div className="mt-12">
            <EmergencyBanner compact />
          </div>
        </Container>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
