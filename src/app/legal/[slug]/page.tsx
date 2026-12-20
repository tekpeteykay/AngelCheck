import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { Container } from "@/components/ui";
import { legalPages } from "@/lib/legal";

export function generateStaticParams() {
  return legalPages.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = legalPages.find((x) => x.slug === slug);
  return p ? { title: p.title, robots: { index: false } } : {};
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const { slug } = await params;
  const page = legalPages.find((x) => x.slug === slug);
  if (!page) notFound();
  return (
    <>
      <PageHero tag="Legal & compliance" title={page.title} lead={page.intro} />
      <section className="py-16 sm:py-20">
        <Container className="max-w-3xl">
          <p className="rounded-2xl bg-lime-300/60 px-5 py-4 text-[14px] text-navy-900">
            Draft for review. Final wording will be published once approved by AngelCheck.
          </p>
          <div className="mt-10 space-y-8">
            {page.sections.map((s) => (
              <div key={s.h}>
                <h2 className="text-[24px] font-medium text-navy-900">{s.h}</h2>
                <p className="mt-3 text-[16.5px] leading-relaxed text-navy-900/75">{s.p}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 flex flex-wrap gap-2">
            {legalPages.filter((p) => p.slug !== slug).map((p) => (
              <Link key={p.slug} href={`/legal/${p.slug}`} className="rounded-full bg-white px-4 py-2 text-[14px] text-navy-900 hover:bg-lime-300">
                {p.title}
              </Link>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
