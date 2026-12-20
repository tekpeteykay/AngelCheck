"use client";

import { useMemo, useState, type ReactNode } from "react";

export type ListRow = {
  id: string;
  title: string;
  /** One short line under the title. */
  subtitle?: string;
  /** Right-hand text, e.g. a price or a date. */
  meta?: string;
  badges?: { text: string; tone?: "lime" | "navy" | "grey" | "red" }[];
  /** Used by the filter chips. */
  group?: string;
  /** Picture or video shown as a small thumbnail. */
  thumb?: string;
  /** Extra words the search box should match. */
  search?: string;
  /** Values the sort menu can order by. */
  sort?: Record<string, string | number>;
  /** The editor shown when the row is opened. */
  body: ReactNode;
};

export type SortOption = { key: string; label: string; desc?: boolean };

const tones = { lime: "bg-lime-400 text-navy-900", navy: "bg-navy-900 text-white", grey: "bg-mist text-navy-900/70", red: "bg-[#fde3e3] text-[#9b1c1f]" };
const isVideo = (u: string) => /\.(mp4|webm)(\?|#|$)/i.test(u);

/**
 * A compact list: one line per item, click to open its editor. Search, sort and group filters
 * appear automatically. Reused by plans, team logins, requests and anything similar.
 */
export function AdminList({
  rows,
  sorts = [],
  groups,
  searchPlaceholder = "Search…",
  initialOpen = null,
  empty = "Nothing here yet.",
  add,
}: {
  rows: ListRow[];
  sorts?: SortOption[];
  groups?: string[];
  searchPlaceholder?: string;
  initialOpen?: string | null;
  empty?: string;
  /** Optional "add new" row: a label and the form to show. */
  add?: { label: string; body: ReactNode };
}) {
  const [open, setOpen] = useState<string | null>(initialOpen);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(sorts[0]?.key ?? "");
  const [group, setGroup] = useState("all");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const opt = sorts.find((s) => s.key === sort);
    const list = rows.filter(
      (r) =>
        (group === "all" || r.group === group) &&
        (!needle || [r.title, r.subtitle, r.meta, r.group, r.search, ...(r.badges ?? []).map((b) => b.text)].join(" ").toLowerCase().includes(needle)),
    );
    if (!opt) return list;
    return [...list].sort((a, b) => {
      const x = a.sort?.[opt.key] ?? "";
      const y = b.sort?.[opt.key] ?? "";
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en-GB", { numeric: true });
      return opt.desc ? -c : c;
    });
  }, [rows, q, sort, sorts, group]);

  const showTools = rows.length > 4 || sorts.length > 1 || (groups?.length ?? 0) > 1;

  return (
    <div>
      {showTools ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder}
            className="field !w-72 !max-w-full !rounded-full !bg-white !py-2.5"
            aria-label="Search the list"
          />
          {sorts.length > 1 ? (
            <label className="flex items-center gap-2 text-[13.5px] font-semibold text-navy-900">
              Sort
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="field !w-auto !rounded-full !bg-white !py-2.5">
                {sorts.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </label>
          ) : null}
          {add ? (
            <button type="button" onClick={() => setOpen(open === "__add" ? null : "__add")} className="ml-auto cursor-pointer rounded-full bg-lime-500 px-5 py-2.5 text-[14px] font-semibold text-navy-900 hover:bg-lime-400">
              + {add.label}
            </button>
          ) : null}
        </div>
      ) : add ? (
        <div className="mb-3 flex justify-end">
          <button type="button" onClick={() => setOpen(open === "__add" ? null : "__add")} className="cursor-pointer rounded-full bg-lime-500 px-5 py-2.5 text-[14px] font-semibold text-navy-900 hover:bg-lime-400">
            + {add.label}
          </button>
        </div>
      ) : null}
      {groups && groups.length > 1 ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {["all", ...groups].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-medium ${group === g ? "bg-navy-900 text-white" : "bg-white text-navy-900/75 hover:bg-white/70"}`}
            >
              {g === "all" ? "All" : g} ({g === "all" ? rows.length : rows.filter((r) => r.group === g).length})
            </button>
          ))}
        </div>
      ) : null}

      {add && open === "__add" ? <div className="mb-3 rounded-[1.25rem] border-2 border-dashed border-lime-500 bg-white p-5">{add.body}</div> : null}

      {shown.length === 0 ? <p className="rounded-[1.25rem] bg-white px-5 py-6 text-[14.5px] text-navy-900/70">{rows.length ? "Nothing matches your search." : empty}</p> : null}

      <ul className="overflow-hidden rounded-[1.25rem] bg-white">
        {shown.map((r) => {
          const isOpen = open === r.id;
          return (
            <li key={r.id} id={`row-${r.id}`} className="border-b border-navy-900/8 last:border-0">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : r.id)}
                aria-expanded={isOpen}
                className={`flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition hover:bg-mist/60 sm:px-5 ${isOpen ? "bg-mist/60" : ""}`}
              >
                {r.thumb ? (
                  <span className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-mist">
                    {isVideo(r.thumb) ? (
                      <video src={r.thumb} muted preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
                    )}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-semibold text-navy-900">{r.title}</span>
                  {r.subtitle ? <span className="block truncate text-[13px] text-navy-900/65">{r.subtitle}</span> : null}
                </span>
                {r.badges?.length ? (
                  <span className="hidden shrink-0 flex-wrap justify-end gap-1 sm:flex">
                    {r.badges.map((b) => (
                      <span key={b.text} className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${tones[b.tone ?? "grey"]}`}>{b.text}</span>
                    ))}
                  </span>
                ) : null}
                {r.meta ? <span className="shrink-0 text-right text-[14px] font-semibold text-navy-900">{r.meta}</span> : null}
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden className={`shrink-0 text-navy-900/50 transition ${isOpen ? "rotate-180" : ""}`}>
                  <path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {isOpen ? <div className="border-t border-navy-900/8 bg-mist/30 p-4 sm:p-5">{r.body}</div> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
