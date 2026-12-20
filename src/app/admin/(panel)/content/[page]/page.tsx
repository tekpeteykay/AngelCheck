import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { listCmsDrafts, listCmsRows } from "@/lib/db";
import { getLiveCms } from "@/lib/cms";
import { mergeValue } from "@/lib/cms/merge";
import { defaults } from "@/lib/cms/defaults";
import { canHide, helpFor, pageById, sectionLabel } from "@/lib/cms/schema";
import { SectionEditor } from "../../../_components/SectionEditor";
import { SectionList } from "../../../_components/SectionList";
import { param } from "../../../_components/bits";

export const dynamic = "force-dynamic";

type D = Record<string, Record<string, unknown>>;

export default async function EditPage({ params, searchParams }: PageProps<"/admin/content/[page]">) {
  await requireAdmin();
  const { page } = await params;
  const sp = await searchParams;
  const info = pageById[page];
  const defs = (defaults as D)[page];
  if (!info || !defs) notFound();
  const ids = Object.keys(defs);
  const section = param(sp.section) && ids.includes(param(sp.section)!) ? param(sp.section)! : ids[0];
  const [cms, rows, drafts] = await Promise.all([getLiveCms(), listCmsRows(), listCmsDrafts()]);
  const draft = drafts.find((d) => d.key === `${page}.${section}`) ?? null;
  const row = rows.find((r) => r.key === `${page}.${section}`);
  const current = (cms.c as unknown as D)[page][section];

  const sections = ids.map((id) => {
    const r = rows.find((x) => x.key === `${page}.${id}`);
    return { id, label: sectionLabel(page, id), edited: !!r, hidden: !!r?.hidden, canHide: canHide(page, id), draft: drafts.some((d) => d.key === `${page}.${id}`) };
  });

  return (
    <div className="mx-auto max-w-[1600px]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-navy-900/65">
            <Link href="/admin/content" className="underline">Website content</Link> › {info.label}
          </p>
          <h1 className="text-[28px] font-semibold tracking-tight text-navy-900">{info.label}</h1>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:max-h-[calc(100svh-3rem)] lg:self-start lg:overflow-y-auto">
          <SectionList page={page} sections={sections} current={section} />
        </aside>
        <SectionEditor
          key={`${page}.${section}.${param(sp.field) ?? ""}`}
          sectionKey={`${page}.${section}`}
          title={sectionLabel(page, section)}
          help={helpFor(page, section)}
          def={defs[section]}
          value={current}
          hidden={!!row?.hidden}
          canHide={canHide(page, section)}
          edited={row?.updated_at ?? null}
          draft={draft ? { value: mergeValue(defs[section], draft.value), hidden: draft.hidden, at: draft.saved_at, by: draft.saved_by } : null}
          viewHref={info.path}
          focus={param(sp.field) ?? null}
        />
      </div>
    </div>
  );
}
