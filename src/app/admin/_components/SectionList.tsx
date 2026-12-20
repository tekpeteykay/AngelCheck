"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type S = {
  id: string;
  label: string;
  edited: boolean;
  hidden: boolean;
  canHide: boolean;
  draft?: boolean;
};

export function SectionList({
  page,
  sections,
  current,
}: {
  page: string;
  sections: S[];
  current: string;
}) {
  const [q, setQ] = useState("");
  const router = useRouter();
  const shown = sections.filter(
    (s) => !q || s.label.toLowerCase().includes(q.toLowerCase()),
  );
  const guard = (e: React.MouseEvent) => {
    if (
      window.__acDirty &&
      !window.confirm(
        "You have unsaved changes in this section. Leave without saving?",
      )
    )
      e.preventDefault();
  };
  return (
    <>
      <label className="block lg:hidden">
        <span className="mb-1.5 block text-[13px] font-semibold text-navy-900">
          Section
        </span>
        <select
          value={current}
          onChange={(e) => {
            if (
              window.__acDirty &&
              !window.confirm(
                "You have unsaved changes in this section. Leave without saving?",
              )
            )
              return;
            router.push(`/admin/content/${page}?section=${e.target.value}`, {
              scroll: false,
            });
          }}
          className="field !bg-white"
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
              {s.draft ? " (draft)" : ""}{s.hidden ? " (hidden)" : s.edited ? " • edited" : ""}
            </option>
          ))}
        </select>
      </label>
      <nav
        aria-label="Sections"
        className="hidden rounded-[1.25rem] bg-white p-3 lg:block"
      >
        {sections.length > 8 ? (
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a section…"
            className="field mb-2 !py-2"
          />
        ) : null}
        <ul className="space-y-0.5">
          {shown.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/content/${page}?section=${s.id}`}
                onClick={guard}
                scroll={false}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-[14px] transition ${s.id === current ? "bg-navy-900 font-semibold text-white" : "text-navy-900 hover:bg-mist"}`}
              >
                <span
                  className={`min-w-0 flex-1 truncate ${s.hidden ? "line-through opacity-60" : ""}`}
                >
                  {s.label}
                </span>
                {s.hidden ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase ${s.id === current ? "bg-white/15" : "bg-mist text-navy-900/70"}`}
                  >
                    Hidden
                  </span>
                ) : null}
                {s.draft ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase ${s.id === current ? "bg-lime-400 text-navy-900" : "bg-navy-900 text-white"}`}
                  >
                    Draft
                  </span>
                ) : null}
                {s.edited && !s.hidden ? (
                  <span
                    className="h-2 w-2 rounded-full bg-lime-500"
                    title="Edited"
                  />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-2 px-3 text-[12px] text-navy-900/65">
          <span className="h-2 w-2 rounded-full bg-lime-500" /> edited
        </p>
      </nav>
    </>
  );
}
