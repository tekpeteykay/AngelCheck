"use client";

import { useMemo, useState, useTransition } from "react";
import type { FeedbackLink, FeedbackNote } from "@/lib/db";
import { newFeedbackLink, toggleFeedbackLink } from "../feedback-actions";
import { btnGhost, btnLime, btnNavy, card, label } from "./bits";

type Note = FeedbackNote & { link_label: string | null };
type Filter = "open" | "done" | "all";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function FeedbackBoard({ origin, links, notes: initial }: { origin: string; links: FeedbackLink[]; notes: Note[] }) {
  const [notes, setNotes] = useState(initial);
  const [filter, setFilter] = useState<Filter>("open");
  const [page, setPage] = useState("all");
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  const pages = useMemo(() => Array.from(new Set(notes.map((n) => n.page))).sort(), [notes]);
  const shown = notes
    .filter((n) => (filter === "all" ? true : n.status === filter))
    .filter((n) => page === "all" || n.page === page)
    .sort((a, b) => (a.status === b.status ? b.created_at.localeCompare(a.created_at) : a.status === "open" ? -1 : 1));
  const grouped = shown.reduce<Record<string, Note[]>>((acc, n) => ((acc[n.page] ??= []).push(n), acc), {});
  const counts = { open: notes.filter((n) => n.status === "open").length, done: notes.filter((n) => n.status === "done").length, all: notes.length };

  const act = async (n: Note, action: "done" | "reopen" | "delete") => {
    setBusy(n.id);
    setErr("");
    const r = await fetch("/api/feedback", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: n.id, action }) });
    const d = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setErr(d.error || "Couldn’t save that. Please try again.");
    setNotes((all) => (d.deleted ? all.filter((x) => x.id !== n.id) : all.map((x) => (x.id === n.id ? { ...x, ...d.note, link_label: x.link_label } : x))));
  };

  const shareUrl = (token: string) => `${origin}/?review=${encodeURIComponent(token)}`;
  const copy = async (token: string) => {
    await navigator.clipboard.writeText(shareUrl(token));
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Share links */}
      <section className={card}>
        <h2 className="text-[18px] font-semibold text-navy-900">Feedback links</h2>
        <p className="mt-1 text-[14px] text-navy-900/65">
          Make one link per person, copy it and send it by email or WhatsApp. Anyone with an active link can add notes, so switch a link off when the review is finished. You can also add notes yourself: open the website while signed in here and add <code className="rounded bg-mist px-1">?feedback</code> to the address.
        </p>
        <form action={(fd) => start(() => newFeedbackLink(fd))} className="mt-4 flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1">
            <label className={label} htmlFor="fb-label">
              Who is it for?
            </label>
            <input id="fb-label" name="label" placeholder="e.g. Sarah (client)" className="mt-1 w-full rounded-xl border border-navy-900/15 px-3 py-2.5 text-[16px]" />
          </div>
          <button disabled={pending} className={btnNavy}>
            {pending ? "Creating…" : "Create link"}
          </button>
        </form>
        {links.length ? (
          <ul className="mt-4 divide-y divide-navy-900/10">
            {links.map((l) => (
              <li key={l.token} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-navy-900">
                    {l.label} {!l.active ? <span className="ml-1 rounded-full bg-navy-900/10 px-2 py-0.5 text-[12px] font-medium">Switched off</span> : null}
                  </p>
                  <p className="truncate text-[13px] text-navy-900/55">{shareUrl(l.token)}</p>
                </div>
                {l.active ? (
                  <button type="button" onClick={() => copy(l.token)} className={btnLime}>
                    {copied === l.token ? "Copied!" : "Copy link"}
                  </button>
                ) : null}
                {l.active ? (
                  <a href={shareUrl(l.token)} target="_blank" rel="noreferrer" className={btnGhost}>
                    Try it
                  </a>
                ) : null}
                <button type="button" disabled={pending} onClick={() => start(() => toggleFeedbackLink(l.token, !l.active))} className={btnGhost}>
                  {l.active ? "Switch off" : "Turn back on"}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Notes */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["open", "done", "all"] as Filter[]).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full px-4 py-2 text-[14px] font-semibold transition ${filter === f ? "bg-navy-800 text-white" : "bg-mist text-navy-900 hover:bg-navy-900/10"}`}>
                {f === "open" ? "To do" : f === "done" ? "Done" : "All"} <span className="opacity-60">{counts[f]}</span>
              </button>
            ))}
          </div>
          {pages.length > 1 ? (
            <select value={page} onChange={(e) => setPage(e.target.value)} className="rounded-xl border border-navy-900/15 bg-white px-3 py-2 text-[16px]">
              <option value="all">All pages</option>
              {pages.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        {err ? <p className="mt-3 text-[14px] text-[#9b1c1f]">{err}</p> : null}

        {shown.length === 0 ? (
          <p className="mt-6 text-[15px] text-navy-900/60">{notes.length ? "Nothing here. Try another filter." : "No feedback yet. Create a link above and send it to your client."}</p>
        ) : (
          <div className="mt-5 space-y-6">
            {Object.entries(grouped).map(([p, list]) => (
              <div key={p}>
                <h3 className="mb-2 text-[14px] font-semibold uppercase tracking-wide text-navy-900/55">
                  {list[0].page_title?.split("|")[0].trim() || p} <span className="font-normal normal-case tracking-normal">· {p}</span>
                </h3>
                <ul className="space-y-2">
                  {list.map((n) => (
                    <li key={n.id} className={`flex flex-wrap gap-4 rounded-2xl border p-4 ${n.status === "done" ? "border-navy-900/5 bg-mist/60" : "border-navy-900/10 bg-white"}`}>
                      <span className={`h-fit rounded-full px-2.5 py-1 text-[13px] font-bold ${n.status === "done" ? "bg-navy-900/10 text-navy-900/60" : "bg-lime-500 text-navy-900"}`}>{n.number}</span>
                      <div className="min-w-0 flex-1">
                        <p className={`whitespace-pre-wrap text-[15px] leading-snug text-navy-900 ${n.status === "done" ? "line-through opacity-60" : ""}`}>{n.comment}</p>
                        <p className="mt-1 text-[13px] text-navy-900/55">
                          {n.author || n.link_label || "Someone"} · {when(n.created_at)}
                          {n.element_text ? ` · on “${n.element_text.length > 60 ? `${n.element_text.slice(0, 60)}…` : n.element_text}”` : ""}
                          {n.viewport_w ? ` · ${n.viewport_w < 768 ? "phone" : n.viewport_w < 1024 ? "tablet" : "desktop"} view` : ""}
                        </p>
                        {n.replies?.length ? (
                          <ul className="mt-2 space-y-1 border-l-2 border-lime-500 pl-3">
                            {n.replies.map((r, i) => (
                              <li key={i} className="text-[13.5px] text-navy-900">
                                <span className="font-semibold">{r.author}:</span> {r.text}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {n.status === "done" && n.resolved_by ? <p className="mt-1 text-[12.5px] text-navy-900/50">Done by {n.resolved_by}{n.resolved_at ? ` · ${when(n.resolved_at)}` : ""}</p> : null}
                      </div>
                      <div className="flex flex-wrap items-start gap-2">
                        <a href={`${n.page}?pin=${n.id}`} target="_blank" rel="noreferrer" className={btnNavy}>
                          Show on page
                        </a>
                        <button type="button" disabled={busy === n.id} onClick={() => act(n, n.status === "done" ? "reopen" : "done")} className={n.status === "done" ? btnGhost : btnLime}>
                          {n.status === "done" ? "Reopen" : "✓ Mark done"}
                        </button>
                        <DeleteButton disabled={busy === n.id} onDelete={() => act(n, "delete")} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function DeleteButton({ disabled, onDelete }: { disabled: boolean; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <button type="button" disabled={disabled} onClick={() => (sure ? onDelete() : setSure(true))} onBlur={() => setSure(false)} className={`${btnGhost} text-[#9b1c1f]`}>
      {sure ? "Yes, delete" : "Delete"}
    </button>
  );
}
