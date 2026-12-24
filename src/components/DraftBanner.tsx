import Link from "next/link";
import { previewingDrafts } from "@/lib/cms";

/** Shown while an admin previews unpublished drafts, so it is never mistaken for the live site. */
export async function DraftBanner() {
  if (!(await previewingDrafts())) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] flex flex-wrap items-center justify-center gap-3 bg-navy-950 px-4 py-2.5 text-[13.5px] text-white">
      <span><strong className="text-lime-400">Preview:</strong> you’re seeing unpublished drafts. Visitors still see the live version.</span>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- an API address, not a page */}
      <a href="/api/admin/preview?exit=1" className="rounded-full bg-white px-3 py-1 font-semibold text-navy-900">Exit preview</a>
      <Link href="/admin/content" className="rounded-full border border-white/30 px-3 py-1 font-semibold">Back to editor</Link>
    </div>
  );
}
