import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { BookingFlow } from "@/components/BookingFlow";
import { Container } from "@/components/ui";
import { countFoundingCustomers, getPlans } from "@/lib/db";
import { isBookable } from "@/lib/checkout";
import { FOUNDING_CUSTOMER_LIMIT } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Book a Service",
  description: "Choose an AngelCheck plan or one-off visit, add your details and pay securely with Stripe.",
};
export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const sp = await searchParams;
  const [plans, founded] = await Promise.all([getPlans(), countFoundingCustomers()]);
  const bookable = plans.filter(isBookable);
  return (
    <>
      <PageHero tag="Book a service" title="Peace of mind, booked in minutes." lead="Choose your plan or visit, tell us who it’s for, and pay securely with Stripe. We’ll call you to arrange your first visit." />
      <section className="py-12 sm:py-16">
        <Container>
          <BookingFlow plans={bookable} foundingRemaining={Math.max(0, FOUNDING_CUSTOMER_LIMIT - founded)} initialPlan={typeof sp.plan === "string" ? sp.plan : undefined} />
        </Container>
      </section>
    </>
  );
}
