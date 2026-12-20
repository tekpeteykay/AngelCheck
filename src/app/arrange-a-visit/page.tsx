import { Media } from "@/components/Media";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { EmergencyBanner } from "@/components/Notices";
import { Rich } from "@/components/Rich";
import { Container, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/cms";
import { getPlan } from "@/lib/db";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("arrange");
}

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
  const cms = await getCms();
  const { c } = cms;
  const a = c.arrange;
  const on = (s: string) => !cms.hidden[`arrange.${s}`];

  return (
    <>
      {on("hero") ? <PageHero tag={a.hero.tag} title={a.hero.title} lead={<Rich text={a.hero.lead} />} /> : <div className="h-28" />}
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="rounded-[1.75rem] bg-white p-6 sm:p-10">
              <EnquiryForm plan={plan ? { id: plan.id, name: plan.name } : null} defaultService={service} defaultArea={area} />
            </div>
            {on("aside") ? (
              <aside className="space-y-4">
                {a.aside.image ? (
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem]">
                    <Media src={a.aside.image} alt={a.aside.imageAlt} sizes="30vw" className="object-cover" />
                  </div>
                ) : null}
                <div className="rounded-[1.5rem] bg-lime-500 p-6">
                  <Tag tone="lime">{a.aside.nextTag}</Tag>
                  <ol className="mt-5 space-y-4">
                    {c.shared.steps.slice(0, Math.max(1, a.aside.stepsShown || 4)).map((s, n) => (
                      <li key={n} className="flex gap-3">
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
            ) : null}
          </div>
        </Container>
      </section>
    </>
  );
}
