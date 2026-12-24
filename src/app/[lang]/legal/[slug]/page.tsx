import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { Rich } from "@/components/Rich";
import { Container } from "@/components/ui";
import { alternates, getCms, getContent, getLang, getT } from "@/lib/i18n/site";
import { defaults } from "@/lib/cms/defaults";

export function generateStaticParams() {
  return defaults.legal.pages.items.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/legal/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getContent()).legal.pages.items.find((x) => x.slug === slug);
  return p ? { title: p.title, alternates: await alternates(`/legal/${slug}`), robots: { index: false } } : {};
}

export default async function LegalPage({ params }: PageProps<"/[lang]/legal/[slug]">) {
  const { slug } = await params;
  const cms = await getCms();
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const L = cms.c.legal;
  const pages = L.pages.items.filter((p) => p.slug);
  const page = pages.find((x) => x.slug === slug);
  if (!page) notFound();
  return (
    <>
      <PageHero tag={t("Legal & compliance")} title={page.title} lead={<Rich text={page.intro} />} />
      <section className="py-16 sm:py-20">
        <Container className="max-w-3xl">
          {L.banner.show && L.banner.text && !cms.hidden["legal.banner"] ? (
            <p className="rounded-2xl bg-lime-300/60 px-5 py-4 text-[14px] text-navy-900"><Rich text={L.banner.text} /></p>
          ) : null}
          {lang !== "en" ? <p className="mt-4 rounded-2xl bg-white px-5 py-4 text-[14px] text-navy-900">{t("This page is only available in English. The English wording is the one that applies.")}</p> : null}
          <div className="mt-10 space-y-8" lang="en" dir="ltr">
            {page.sections.map((s, n) => (
              <div key={n}>
                {s.heading ? <h2 className="text-[24px] font-medium text-navy-900">{s.heading}</h2> : null}
                <p className="mt-3 text-[16.5px] leading-relaxed text-navy-900/75"><Rich text={s.text} /></p>
              </div>
            ))}
          </div>
          <div className="mt-14 flex flex-wrap gap-2">
            {pages.filter((p) => p.slug !== slug).map((p) => (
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
