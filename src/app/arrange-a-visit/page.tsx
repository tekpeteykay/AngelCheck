import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Container, EmergencyBanner, Tag } from "@/components/ui";
import { steps } from "@/lib/content";
import { getPlan } from "@/lib/db";

export const metadata: Metadata = {
  title: "Arrange a Visit",
  description: "Tell us who needs support and what you hope to achieve. AngelCheck will personalise a service and confirm suitability before any payment.",
};

export default async function ArrangePage({ searchParams }: PageProps<"/arrange-a-visit">) {
  const sp = await searchParams;
  const planId = typeof sp.plan === "string" ? sp.plan : "";
  const plan = planId ? await getPlan(planId) : null;
  const service =
    typeof sp.service === "string"
      ? sp.service
      : plan?.kind === "international"
        ? "international-plan"
        : plan?.id.startsWith("welfare")
          ? "welfare-check"
          : plan
            ? "regular-visits"
            : undefined;
  const area = typeof sp.area === "string" ? sp.area.slice(0, 40) : "";

  return (
    <>
      <PageHero tag="Arrange a visit" title="Let’s get started." lead="Tell us about your needs. We’ll personalise your service, confirm suitability and availability, and only then send a secure payment link." />
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="rounded-[1.75rem] bg-white p-6 sm:p-10">
              <EnquiryForm plan={plan ? { id: plan.id, name: plan.name } : null} defaultService={service} defaultArea={area} />
            </div>
            <aside className="space-y-4">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem]">
                <Image src="/images/hero-1.jpg" alt="" fill sizes="30vw" className="object-cover" />
              </div>
              <div className="rounded-[1.5rem] bg-lime-500 p-6">
                <Tag tone="lime">What happens next</Tag>
                <ol className="mt-5 space-y-4">
                  {steps.slice(0, 4).map((s, n) => (
                    <li key={s.title} className="flex gap-3">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 font-display text-[13px] font-semibold text-lime-400">{n + 1}</span>
                      <span>
                        <span className="block font-semibold text-navy-900">{s.title}</span>
                        <span className="text-[14px] text-navy-900/75">{s.copy}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
              <EmergencyBanner compact tone="navy" />
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
