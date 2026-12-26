"use client";

import { useState, type ReactNode } from "react";
import { ceiling } from "@/lib/app/org-numbers";
import { cx } from "../../ui";

// Charts for organisations. Each one has a key when it shows more than one thing, words on touch or hover,
// and its numbers in a table underneath, so nothing depends on colour or on having a mouse.

export type Series = { key: string; label: string; colour: string };
export type Row = { label: string; /** Longer, for the words on hover and the table. */ name: string; values: Record<string, number | null>; note?: string };

export function Card({ title, text, children, className }: { title: string; text?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx("glass min-w-0 rounded-[1.9rem] p-5", className)}>
      <h2 className="text-[18.5px] font-semibold text-fg">{title}</h2>
      {text ? <p className="mt-0.5 text-[14.5px] leading-snug text-fg/70">{text}</p> : null}
      {children}
    </section>
  );
}

/** Upright bars over time. More than one series is stacked, in the order given. */
export function Columns({ rows, series, unit = "", max, first }: { rows: Row[]; series: Series[]; unit?: string; max?: number; /** What the first column of the table holds. */ first: string }) {
  const [on, setOn] = useState<number | null>(null);
  const total = (r: Row) => series.reduce((n, s) => n + (r.values[s.key] ?? 0), 0);
  const top = max ?? ceiling(Math.max(...rows.map(total), 0));
  // With many bars there isn't room for every name, so some are left out.
  const every = Math.ceil(rows.length / 7);
  // Phones have room for about half of those.
  const few = Math.ceil(rows.length / 4);
  const here = on === null ? null : rows[on];
  return (
    <div className="mt-4">
      {series.length > 1 ? (
        <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[14px] text-fg/75">
          {series.map((s) => <li key={s.key} className="flex items-center gap-2"><span className="h-3 w-3 rounded-[4px]" style={{ background: s.colour }} />{s.label}</li>)}
        </ul>
      ) : null}
      <div className="flex gap-2.5">
        <div aria-hidden className="flex h-44 flex-col justify-between text-end text-[12.5px] leading-none tabular-nums text-fg/65">{[top, top / 2, 0].map((n) => <span key={n} className="-my-1.5">{n.toLocaleString("en-GB")}{unit}</span>)}</div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-44 flex-col justify-between">{[0, 1, 2].map((n) => <span key={n} className="h-px bg-fg/12" />)}</div>
          <ul className="relative flex h-44" onPointerLeave={() => setOn(null)}>
            {rows.map((r, i) => {
              const parts = series.filter((s) => r.values[s.key]);
              return (
                <li key={r.name} tabIndex={0} aria-label={`${r.name}: ${series.map((s) => `${s.label} ${r.values[s.key] === null ? "none" : `${r.values[s.key]}${unit}`}`).join(", ")}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} className="cx-column relative flex h-full min-w-0 flex-1 flex-col-reverse items-center gap-[2px] rounded-lg outline-offset-[-2px]">
                  {parts.map((s, j) => <span key={s.key} className={cx("cx-bar block w-[62%] max-w-6 shrink-0", j === parts.length - 1 && "rounded-t-[4px]")} style={{ height: `calc(${((r.values[s.key] ?? 0) / top) * 100}% - ${j ? 2 : 0}px)`, minHeight: 2, background: s.colour }} />)}
                </li>
              );
            })}
          </ul>
          {here && on !== null ? (
            <div aria-hidden className="no-print pointer-events-none absolute bottom-[calc(100%-1rem)] z-10 w-max max-w-[15rem] rounded-2xl bg-navy-900 px-3.5 py-2.5 text-[14px] text-white shadow-xl dark:ring-1 dark:ring-white/20" style={on < rows.length / 2 ? { left: `${(on / rows.length) * 100}%` } : { right: `${((rows.length - 1 - on) / rows.length) * 100}%` }}>
              <p className="mb-1 text-white/80">{here.name}</p>
              {series.map((s) => <p key={s.key} className="flex items-center gap-2"><span className="h-[3px] w-3 rounded-full" style={{ background: s.colour }} /><strong className="font-semibold tabular-nums">{here.values[s.key] === null ? "–" : `${here.values[s.key]!.toLocaleString("en-GB")}${unit}`}</strong><span className="text-white/80">{s.label}</span></p>)}
              {here.note ? <p className="mt-1 text-white/80">{here.note}</p> : null}
            </div>
          ) : null}
          <div aria-hidden className="mt-2 flex text-[12.5px] text-fg/65">{rows.map((r, i) => <span key={r.name} className="relative h-4 flex-1">{i % every === 0 || i % few === 0 ? <span className={cx("absolute left-1/2 -translate-x-1/2 whitespace-nowrap", i % few !== 0 && "max-sm:hidden", i % every !== 0 && "sm:hidden")}>{r.label}</span> : null}</span>)}</div>
        </div>
      </div>
      <Numbers head={[first, ...series.map((s) => s.label)]} rows={rows.map((r) => [r.name, ...series.map((s) => (r.values[s.key] === null ? "–" : `${r.values[s.key]!.toLocaleString("en-GB")}${unit}`))])} />
    </div>
  );
}

/** Sideways bars, longest names on the left, each with its number at the end. */
export function Bars({ rows, colour }: { rows: { label: string; n: number }[]; colour: string }) {
  const all = rows.reduce((n, r) => n + r.n, 0);
  const top = Math.max(...rows.map((r) => r.n), 1);
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="mb-1 flex justify-between gap-3 text-[14.5px] text-fg"><span>{r.label}</span><span className="tabular-nums"><strong className="font-semibold">{all ? Math.round((r.n / all) * 100) : 0}%</strong> <span className="text-fg/65">({r.n})</span></span></span>
          <span className="block h-3 rounded-r-[4px] bg-fg/[0.06]"><span className="block h-full rounded-r-[4px]" style={{ width: `${(r.n / top) * 100}%`, background: colour }} /></span>
        </li>
      ))}
    </ul>
  );
}

export function Numbers({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <details className="no-print mt-3 text-[14px] text-fg">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-link">See the numbers</summary>
      <div className="overflow-x-auto">
        <table className="w-full text-start tabular-nums">
          <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={cx("whitespace-nowrap px-2 py-2 font-semibold text-fg/70", i ? "text-end" : "text-start")}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]} className="border-t border-fg/10">{r.map((c, i) => <td key={i} className={cx("whitespace-nowrap px-2 py-2", i > 0 && "text-end")}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
