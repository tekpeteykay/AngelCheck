"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { FlatField } from "@/lib/cms/schema";

type Section = { page: string; pageLabel: string; section: string; label: string };

function snippet(value: string, terms: string[]) {
  const plain = value.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  const lower = plain.toLowerCase();
  const at = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  const start = Math.max(0, at - 50);
  const text = (start > 0 ? "…" : "") + plain.slice(start, start + 170) + (plain.length > start + 170 ? "…" : "");
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-lime-300 px-0.5 text-navy-900">{part}</mark> : part));
}

export function ContentSearch({ fields, sections, pageLabels, children }: { fields: FlatField[]; sections: Section[]; pageLabels: Record<string, string>; children: React.ReactNode }) {
  const [q, setQ] = useState("");
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);

  const results = useMemo(() => {
    if (!terms.length) return null;
    const secHits = sections.filter((s) => terms.every((t) => `${s.label} ${s.pageLabel}`.toLowerCase().includes(t))).slice(0, 12);
    const fieldHits = fields
      .map((f) => {
        const hay = `${f.value} ${f.crumbs} ${pageLabels[f.page]}`.toLowerCase();
        if (!terms.every((t) => hay.includes(t))) return null;
        const score = terms.reduce((n, t) => n + (f.value.toLowerCase().includes(t) ? 2 : 0) + (f.crumbs.toLowerCase().includes(t) ? 1 : 0), 0);
        return { f, score };
      })
      .filter((x): x is { f: FlatField; score: number } => !!x)
      .sort((a, b) => b.score - a.score)
      .slice(0, 80);
    return { secHits, fieldHits };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, fields, sections]);

  return (
    <div>
      <div className="relative">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-navy-900/45" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
          placeholder="Search any word on the website, e.g. “price”, “DBS”, “Solihull”, “footer”…"
          className="field !rounded-full !bg-white !py-4 !pl-14 !text-[16px]"
          aria-label="Search website content"
        />
      </div>
      {results ? (
        <div className="mt-5 space-y-5">
          {results.secHits.length ? (
            <div>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-900/50">Sections</p>
              <div className="flex flex-wrap gap-2">
                {results.secHits.map((s) => (
                  <Link key={s.page + s.section} href={`/admin/content/${s.page}?section=${s.section}`} className="rounded-full bg-white px-4 py-2 text-[14px] font-medium text-navy-900 hover:bg-lime-300">
                    {s.pageLabel} › {s.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
          <div>
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-900/50">
              {results.fieldHits.length ? `${results.fieldHits.length === 80 ? "80+" : results.fieldHits.length} matching fields` : "No matching text"}
            </p>
            <ul className="space-y-2">
              {results.fieldHits.map(({ f }) => (
                <li key={`${f.page}.${f.section}.${f.path}`}>
                  <Link href={`/admin/content/${f.page}?section=${f.section}&field=${encodeURIComponent(f.path)}`} className="block rounded-2xl bg-white px-5 py-3.5 hover:ring-2 hover:ring-lime-500">
                    <p className="text-[12.5px] font-semibold text-navy-700/75">
                      {pageLabels[f.page]} › {sections.find((s) => s.page === f.page && s.section === f.section)?.label}
                      {f.crumbs ? ` › ${f.crumbs}` : ""}
                    </p>
                    <p className="mt-1 text-[14.5px] leading-relaxed text-navy-900">{snippet(f.value, terms)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="mt-6">{children}</div>
      )}
    </div>
  );
}
