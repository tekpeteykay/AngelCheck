import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { BookingFlow } from "@/components/BookingFlow";
import { addressSearchEnabled } from "@/lib/address-lookup";
import { Container } from "@/components/ui";
import { publicPricing } from "@/lib/i18n/site";
import { isBookable } from "@/lib/checkout";
import { FOUNDING_CUSTOMER_LIMIT } from "@/lib/pricing";
import { getCms, pageMeta } from "@/lib/i18n/site";
import { Rich } from "@/components/Rich";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("book");
}
export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: PageProps<"/[lang]/book">) {
  const sp = await searchParams;
  const [cms, { plans, founded }] = await Promise.all([getCms(), publicPricing()]);
  const b = cms.c.book;
  const bookable = plans.filter(isBookable);
  return (
    <>
      {!cms.hidden["book.hero"] ? <PageHero tag={b.hero.tag} title={b.hero.title} lead={<Rich text={b.hero.lead} />} /> : <div className="h-28" />}
      <section className="py-12 sm:py-16">
        <Container>
          <BookingFlow plans={bookable} foundingRemaining={Math.max(0, FOUNDING_CUSTOMER_LIMIT - founded)} initialPlan={typeof sp.plan === "string" ? sp.plan : undefined} text={b.flow} areas={cms.c.settings.coverage.areas} addressSearch={addressSearchEnabled()} />
        </Container>
      </section>
    </>
  );
}
