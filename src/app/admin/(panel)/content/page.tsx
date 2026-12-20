import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { listCmsDrafts, listCmsRows } from "@/lib/db";
import { publishAllDrafts } from "../../actions";
import { getCms } from "@/lib/cms";
import { defaults } from "@/lib/cms/defaults";
import { flatten, pages, sectionLabel } from "@/lib/cms/schema";
import { ContentSearch } from "../../_components/ContentSearch";
import { Notice, PageTitle, card, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function ContentHome({ searchParams }: PageProps<"/admin/content">) {
  await requireAdmin();
  const sp = await searchParams;
  const [{ c }, rows, drafts] = await Promise.all([getCms(), listCmsRows(), listCmsDrafts()]);
  const fields = flatten(c as unknown as Record<string, Record<string, unknown>>);
  const pageLabels = Object.fromEntries(pages.map((p) => [p.id, p.label]));
  const sections = pages.flatMap((p) =>
    Object.keys((defaults as Record<string, Record<string, unknown>>)[p.id]).map((s) => ({ page: p.id, pageLabel: p.label, section: s, label: sectionLabel(p.id, s) })),
  );
  const edited = new Set(rows.map((r) => r.key.split(".")[0]));
  const drafted = new Set(drafts.map((d) => d.key.split(".")[0]));
  const hidden = rows.filter((r) => r.hidden);
  const groups = ["Site-wide", "Pages", "Booking & payment", "Other"] as const;

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Website content" lead="Pick a page, then a section, and change anything you see. Or search for the words you want to change." />
      {param(sp.published) ? <Notice>Published {param(sp.published)} draft{param(sp.published) === "1" ? "" : "s"}. The website is updated.</Notice> : null}
      <ContentSearch fields={fields} sections={sections} pageLabels={pageLabels}>
        {drafts.length ? (
          <section className={`${card} mb-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold text-navy-900">Drafts waiting to publish ({drafts.length})</h2>
                <p className="mt-1 text-[14px] text-navy-900/70">Saved but not on the website yet. Open one to check it, or publish them all together.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="/api/admin/preview?path=/" target="_blank" rel="noreferrer" className="rounded-full border border-navy-900/15 px-4 py-2.5 text-[14px] font-semibold text-navy-900 hover:border-navy-900/40">Preview drafts ↗</a>
                <form action={publishAllDrafts}>
                  <button className="cursor-pointer rounded-full bg-lime-500 px-5 py-2.5 text-[14px] font-semibold text-navy-900 hover:bg-lime-400">Publish all</button>
                </form>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {drafts.map((d) => {
                const [p, s] = d.key.split(".");
                return (
                  <Link key={d.key} href={`/admin/content/${p}?section=${s}`} className="rounded-full bg-mist px-4 py-2 text-[14px] text-navy-900 hover:bg-lime-300">
                    {pageLabels[p] ?? p} › {sectionLabel(p, s)} <span className="text-navy-900/60">· {d.saved_by || "someone"}, {new Date(d.saved_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
        {param(sp.hidden) || hidden.length ? (
          <section className={`${card} mb-6`}>
            <h2 className="text-[17px] font-semibold text-navy-900">Hidden sections ({hidden.length})</h2>
            {hidden.length === 0 ? <p className="mt-2 text-[14.5px] text-navy-900/70">Nothing is hidden. Use the switch next to any section to hide it from the website.</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {hidden.map((r) => {
                const [p, s] = r.key.split(".");
                return (
                  <Link key={r.key} href={`/admin/content/${p}?section=${s}`} className="rounded-full bg-mist px-4 py-2 text-[14px] text-navy-900 hover:bg-lime-300">
                    {pageLabels[p]} › {sectionLabel(p, s)}
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
        {groups.map((g) => (
          <section key={g} className="mb-8">
            <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-navy-900/65">{g}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {pages
                .filter((p) => p.group === g)
                .map((p) => {
                  const count = Object.keys((defaults as Record<string, Record<string, unknown>>)[p.id]).length;
                  return (
                    <Link key={p.id} href={`/admin/content/${p.id}`} className={`${card} group block hover:ring-2 hover:ring-lime-500`}>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[18px] font-semibold text-navy-900">{p.label}</h3>
                        <span className="flex gap-1">
                          {drafted.has(p.id) ? <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11.5px] font-semibold text-white">Draft</span> : null}
                          {edited.has(p.id) ? <span className="rounded-full bg-lime-300 px-2.5 py-0.5 text-[11.5px] font-semibold text-navy-900">Edited</span> : null}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[14px] leading-relaxed text-navy-900/70">{p.blurb}</p>
                      <p className="mt-3 text-[13px] font-semibold text-navy-700">{count} sections →</p>
                    </Link>
                  );
                })}
            </div>
          </section>
        ))}
      </ContentSearch>
    </div>
  );
}
