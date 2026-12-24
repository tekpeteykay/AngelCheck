"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Client feedback markers.
 * A reviewer opens any page with ?review=<link token> (from Admin → Client feedback). The token is
 * remembered in this browser, so they can browse the whole site and drop numbered pins anywhere.
 * Admins open a pin from the admin list (?pin=<id>), which scrolls to it so they can reply or mark it done.
 * For everyone else this component renders nothing and makes no requests.
 */

type Reply = { author: string; text: string; at: string; admin: boolean };
type Note = {
  id: string;
  number: number;
  page: string;
  selector: string | null;
  rel_x: number | null;
  rel_y: number | null;
  page_x: number | null;
  page_y: number | null;
  viewport_w: number | null;
  element_text: string | null;
  comment: string;
  author: string | null;
  status: "open" | "done";
  replies: Reply[];
  created_at: string;
};
type Draft = { selector: string; rel_x: number; rel_y: number; page_x: number; page_y: number; viewport_w: number; element_text: string };

const TOKEN_KEY = "ac_review_token";
const NAME_KEY = "ac_review_name";
const ROOT_ATTR = "data-feedback-ui";

function cssPath(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.body && node !== document.documentElement) {
    const id = node.id;
    // Stable, hand-written ids only (React's generated ids change between builds).
    if (id && /^[A-Za-z][\w-]*$/.test(id) && document.querySelectorAll(`#${CSS.escape(id)}`).length === 1) {
      parts.unshift(`#${CSS.escape(id)}`);
      return parts.join(" > ");
    }
    const tag = node.tagName.toLowerCase();
    const parent: Element | null = node.parentElement;
    if (parent) {
      const same = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
      parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(node) + 1})` : tag);
    } else parts.unshift(tag);
    node = parent;
  }
  parts.unshift("body");
  return parts.join(" > ");
}

function snippet(el: Element) {
  const img = el as HTMLImageElement;
  const t = (el.getAttribute("aria-label") || (el.tagName === "IMG" ? img.alt : "") || (el as HTMLElement).innerText || "").replace(/\s+/g, " ").trim();
  return t.slice(0, 120);
}

/** Where a pin sits on the page right now, in document pixels. */
function position(n: Pick<Note, "selector" | "rel_x" | "rel_y" | "page_x" | "page_y" | "viewport_w">) {
  if (n.selector) {
    try {
      const el = document.querySelector(n.selector);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          return { x: r.left + window.scrollX + (n.rel_x ?? 0.5) * r.width, y: r.top + window.scrollY + (n.rel_y ?? 0.5) * r.height, exact: true };
        }
      }
    } catch {
      /* bad selector: fall back */
    }
  }
  const scale = n.viewport_w ? window.innerWidth / n.viewport_w : 1;
  return { x: Math.min((n.page_x ?? 40) * scale, document.documentElement.scrollWidth - 20), y: n.page_y ?? 40, exact: false };
}

const ago = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

const btn = "cursor-pointer whitespace-nowrap rounded-full px-3 py-2 text-[13px] sm:px-3.5 sm:text-[13.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const field = "w-full rounded-xl border border-navy-900/15 bg-white px-3 py-2 text-[16px] text-navy-900 outline-none focus:border-navy-700";

export function FeedbackLayer() {
  const pathname = usePathname();
  const [token, setToken] = useState<string | null>(null);
  const [pinParam, setPinParam] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [reviewer, setReviewer] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const [hover, setHover] = useState<DOMRect | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [, setTick] = useState(0);
  const [mounted, setMounted] = useState(false);
  const focusedPin = useRef<string | null>(null);

  // Read ?review= and ?pin= on every page change.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const fromUrl = q.get("review");
    if (fromUrl) localStorage.setItem(TOKEN_KEY, fromUrl);
    const t = fromUrl || localStorage.getItem(TOKEN_KEY);
    const pin = q.get("pin");
    // Reading the URL and localStorage must happen after hydration.
    /* eslint-disable react-hooks/set-state-in-effect */
    setMounted(true);
    setToken(t);
    setPinParam(pin);
    setEnabled(!!t || !!pin || q.has("feedback"));
    setDraft(null);
    setOpenId(null);
    setMarking(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [pathname]);

  const load = useCallback(async () => {
    const q = new URLSearchParams({ page: pathname || "/" });
    if (token) q.set("token", token);
    const r = await fetch(`/api/feedback?${q}`, { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 403 && token) localStorage.removeItem(TOKEN_KEY);
      setError(d.error || "Feedback isn’t available.");
      setNotes([]);
      return;
    }
    setError("");
    setAdmin(!!d.admin);
    setReviewer(d.reviewer || "");
    setNotes(d.notes || []);
  }, [pathname, token]);

  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [enabled, load]);

  // Keep pins stuck to their spot while the page lays out, animates and resizes.
  useEffect(() => {
    if (!enabled) return;
    const bump = () => setTick((n) => n + 1);
    const t = setInterval(bump, 500);
    window.addEventListener("resize", bump);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", bump);
    };
  }, [enabled]);

  // Jump to a pin opened from the admin list.
  useEffect(() => {
    if (!pinParam || focusedPin.current === pinParam) return;
    const n = notes.find((x) => x.id === pinParam);
    if (!n) return;
    focusedPin.current = pinParam;
    /* eslint-disable react-hooks/set-state-in-effect */
    if (n.status === "done") setShowDone(true);
    setHidden(false);
    setOpenId(n.id);
    /* eslint-enable react-hooks/set-state-in-effect */
    const go = () => {
      const p = position(n);
      window.scrollTo({ top: Math.max(0, p.y - window.innerHeight / 2), behavior: "smooth" });
    };
    setTimeout(go, 400);
    setTimeout(go, 1600); // again once reveal animations have settled
  }, [pinParam, notes]);

  // Marking mode: hover outline, click to place a pin. Clicks don't follow links while marking.
  useEffect(() => {
    if (!marking) return;
    const inUi = (e: Event) => (e.target as Element | null)?.closest?.(`[${ROOT_ATTR}]`);
    const target = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y);
      return el && !el.closest(`[${ROOT_ATTR}]`) ? el : null;
    };
    const move = (e: PointerEvent) => {
      if (inUi(e)) return setHover(null);
      const el = target(e.clientX, e.clientY);
      setHover(el ? el.getBoundingClientRect() : null);
    };
    const block = (e: Event) => {
      if (inUi(e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const click = (e: MouseEvent) => {
      if (inUi(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = target(e.clientX, e.clientY);
      if (!el) return;
      const r = el.getBoundingClientRect();
      setDraft({
        selector: cssPath(el),
        rel_x: r.width ? (e.clientX - r.left) / r.width : 0.5,
        rel_y: r.height ? (e.clientY - r.top) / r.height : 0.5,
        page_x: e.clientX + window.scrollX,
        page_y: e.clientY + window.scrollY,
        viewport_w: window.innerWidth,
        element_text: snippet(el),
      });
      setMarking(false);
      setHover(null);
      setOpenId(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMarking(false);
        setHover(null);
      }
    };
    document.addEventListener("pointermove", move, true);
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "touchstart"]) document.addEventListener(t, block, { capture: true, passive: false });
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key);
    document.documentElement.style.cursor = "crosshair";
    return () => {
      document.removeEventListener("pointermove", move, true);
      for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "touchstart"]) document.removeEventListener(t, block, { capture: true });
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", key);
      document.documentElement.style.cursor = "";
    };
  }, [marking]);

  const send = async (method: "POST" | "PATCH", body: Record<string, unknown>) => {
    const r = await fetch("/api/feedback", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, token }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Something went wrong. Please try again.");
    return d;
  };

  const visible = useMemo(() => notes.filter((n) => showDone || n.status === "open"), [notes, showDone]);
  const openCount = notes.filter((n) => n.status === "open").length;

  if (!mounted || !enabled || pathname?.startsWith("/admin")) return null;

  const exit = () => {
    localStorage.removeItem(TOKEN_KEY);
    setEnabled(false);
    setToken(null);
  };

  const ui = (
    <div {...{ [ROOT_ATTR]: "" }} className="font-[family-name:var(--font-text-src)]">
      {/* Hover outline while marking */}
      {marking && hover ? (
        <div className="pointer-events-none fixed z-[2147483000] rounded-md border-2 border-dashed border-lime-500 bg-lime-400/10" style={{ left: hover.left - 3, top: hover.top - 3, width: hover.width + 6, height: hover.height + 6 }} />
      ) : null}

      {/* Pins */}
      {!hidden ? (
        <div className="absolute left-0 top-0 z-[2147483001] h-0 w-0">
          {visible.map((n) => {
            const p = position(n);
            const open = openId === n.id;
            return (
              <div key={n.id} className="absolute" style={{ left: p.x, top: p.y }}>
                <button
                  type="button"
                  onClick={() => {
                    setOpenId(open ? null : n.id);
                    setDraft(null);
                  }}
                  aria-label={`Feedback note ${n.number}`}
                  className={`-translate-x-1/2 -translate-y-full cursor-pointer rounded-full rounded-bl-none border-2 border-white px-2 py-1 text-[13px] font-bold leading-none shadow-lg transition hover:scale-110 ${n.status === "done" ? "bg-navy-900/50 text-white" : "bg-lime-500 text-navy-900"} ${open ? "ring-4 ring-lime-400/60" : ""} ${pinParam === n.id ? "animate-pulse" : ""}`}
                  style={{ minWidth: 28 }}
                >
                  {n.status === "done" ? "✓" : ""}
                  {n.number}
                </button>
                {open ? (
                  <NoteCard
                    note={n}
                    admin={admin}
                    onClose={() => setOpenId(null)}
                    onChange={(updated) => setNotes((all) => (updated ? all.map((x) => (x.id === updated.id ? updated : x)) : all.filter((x) => x.id !== n.id)))}
                    send={send}
                  />
                ) : null}
              </div>
            );
          })}
          {draft ? (
            <div className="absolute" style={{ left: draft.page_x, top: draft.page_y }}>
              <span className="block -translate-x-1/2 -translate-y-full rounded-full rounded-bl-none border-2 border-white bg-lime-500 px-2 py-1 text-[13px] font-bold leading-none text-navy-900 shadow-lg">+</span>
              <Composer
                draft={draft}
                defaultName={reviewer}
                admin={admin}
                onCancel={() => setDraft(null)}
                onSave={async (comment, author) => {
                  const d = await send("POST", { ...draft, comment, author, page: pathname, page_title: document.title });
                  setNotes((all) => [...all, d.note]);
                  setDraft(null);
                  setOpenId(d.note.id);
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Notes list for this page */}
      {listOpen ? (
        <div className="fixed bottom-20 left-3 z-[2147483002] max-h-[60svh] w-[min(360px,calc(100vw-24px))] overflow-auto rounded-2xl bg-white p-3 text-navy-900 shadow-2xl ring-1 ring-navy-900/10">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-[14px] font-semibold">Notes on this page</p>
            <label className="flex cursor-pointer items-center gap-1.5 text-[12.5px] text-navy-900/70">
              <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show done
            </label>
          </div>
          {visible.length === 0 ? <p className="px-1 py-3 text-[13.5px] text-navy-900/60">No notes here yet. Press “Add note”, then click the spot you want to comment on.</p> : null}
          <ul className="space-y-1">
            {visible.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    setHidden(false);
                    setOpenId(n.id);
                    window.scrollTo({ top: Math.max(0, position(n).y - window.innerHeight / 2), behavior: "smooth" });
                  }}
                  className="flex w-full cursor-pointer gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-navy-900/5"
                >
                  <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold ${n.status === "done" ? "bg-navy-900/15" : "bg-lime-500"}`}>{n.number}</span>
                  <span className="min-w-0 text-[13.5px] leading-snug">
                    <span className={n.status === "done" ? "line-through opacity-60" : ""}>{n.comment.length > 110 ? `${n.comment.slice(0, 110)}…` : n.comment}</span>
                    <span className="mt-0.5 block text-[12px] text-navy-900/55">
                      {n.author} · {ago(n.created_at)}
                      {n.replies?.length ? ` · ${n.replies.length} repl${n.replies.length === 1 ? "y" : "ies"}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Toolbar */}
      <div className="fixed bottom-3 left-3 z-[2147483002] flex max-w-[calc(100vw-24px)] items-center gap-1 rounded-full bg-navy-900 p-1.5 sm:gap-1.5 sm:pl-4 text-white shadow-2xl ring-1 ring-white/10">
        {error ? (
          <>
            <span className="text-[13.5px]">{error}</span>
            <button type="button" onClick={exit} className={`${btn} bg-white/10 hover:bg-white/20`}>
              Close
            </button>
          </>
        ) : (
          <>
            <span className="mr-1 hidden text-[13.5px] font-semibold sm:inline">
              Feedback<span className="font-normal text-white/60">{reviewer ? ` · ${reviewer}` : ""}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setMarking(!marking);
                setDraft(null);
                setOpenId(null);
                setHidden(false);
              }}
              className={`${btn} ${marking ? "bg-white text-navy-900" : "bg-lime-500 text-navy-900 hover:bg-lime-400"}`}
            >
              {marking ? "Click a spot · Cancel" : "+ Add note"}
            </button>
            <button type="button" onClick={() => setListOpen(!listOpen)} className={`${btn} ${listOpen ? "bg-white/25" : "bg-white/10 hover:bg-white/20"}`}>
              Notes {openCount ? <span className="ml-1 rounded-full bg-lime-500 px-1.5 text-[12px] text-navy-900">{openCount}</span> : null}
            </button>
            <button type="button" onClick={() => setHidden(!hidden)} className={`${btn} bg-white/10 hover:bg-white/20`}>
              {hidden ? "Show" : "Hide"}<span className="hidden sm:inline"> pins</span>
            </button>
            {admin ? (
              // eslint-disable-next-line @next/next/no-html-link-for-pages -- the admin is a separate app shell, so it always loads in full
              <a href="/admin/feedback" className={`${btn} bg-white/10 hover:bg-white/20`}>
                All<span className="hidden sm:inline"> feedback</span>
              </a>
            ) : (
              <button type="button" onClick={exit} className={`${btn} bg-white/10 hover:bg-white/20`} title="Leave feedback mode in this browser">
                Exit
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );

  return createPortal(ui, document.body);
}

function Popover({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const over = r.right - (window.innerWidth - 12);
    const under = 12 - r.left;
    // Keep the card on screen on narrow phones.
    setShift(over > 0 ? -over : under > 0 ? under : 0);
  }, []);
  return (
    <div ref={ref} className="absolute left-0 top-2 w-[min(320px,calc(100vw-24px))] -translate-x-6 rounded-2xl bg-white p-3.5 text-left text-navy-900 shadow-2xl ring-1 ring-navy-900/10" style={{ marginLeft: shift }}>
      {children}
    </div>
  );
}

function Composer({ draft, defaultName, admin, onCancel, onSave }: { draft: Draft; defaultName: string; admin: boolean; onCancel: () => void; onSave: (comment: string, author: string) => Promise<void> }) {
  const [comment, setComment] = useState("");
  const [name, setName] = useState(() => (typeof window !== "undefined" && localStorage.getItem(NAME_KEY)) || defaultName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <Popover>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!comment.trim()) return setErr("Please write your note.");
          setBusy(true);
          setErr("");
          try {
            if (!admin) localStorage.setItem(NAME_KEY, name.trim());
            await onSave(comment.trim(), admin ? "" : name.trim());
          } catch (x) {
            setErr((x as Error).message);
            setBusy(false);
          }
        }}
      >
        <p className="text-[14px] font-semibold">New note</p>
        {draft.element_text ? <p className="mt-0.5 truncate text-[12.5px] text-navy-900/55">On: “{draft.element_text}”</p> : null}
        <textarea autoFocus rows={4} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What would you like changed here?" className={`${field} mt-2 resize-y`} />
        {!admin ? <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={`${field} mt-2`} /> : null}
        {err ? <p className="mt-2 text-[13px] text-[#9b1c1f]">{err}</p> : null}
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={`${btn} border border-navy-900/15 hover:border-navy-900/40`}>
            Cancel
          </button>
          <button disabled={busy} className={`${btn} bg-navy-800 text-white hover:bg-navy-700`}>
            {busy ? "Saving…" : "Save note"}
          </button>
        </div>
      </form>
    </Popover>
  );
}

function NoteCard({
  note,
  admin,
  onClose,
  onChange,
  send,
}: {
  note: Note;
  admin: boolean;
  onClose: () => void;
  onChange: (n: Note | null) => void;
  send: (method: "POST" | "PATCH", body: Record<string, unknown>) => Promise<{ note?: Note; deleted?: boolean }>;
}) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sure, setSure] = useState(false);
  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    setErr("");
    try {
      const d = await send("PATCH", { id: note.id, action, ...extra, author: localStorage.getItem(NAME_KEY) || "" });
      onChange(d.deleted ? null : (d.note ?? null));
      if (action === "reply") setReply("");
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(false);
  };
  return (
    <Popover>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] text-navy-900/60">
          <span className="font-bold text-navy-900">#{note.number}</span> · {note.author} · {ago(note.created_at)}
          {note.status === "done" ? <span className="ml-1.5 rounded-full bg-lime-300 px-2 py-0.5 text-[11.5px] font-semibold text-navy-900">Done</span> : null}
        </p>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 cursor-pointer rounded-full px-2 text-[18px] leading-none text-navy-900/50 hover:text-navy-900">
          ×
        </button>
      </div>
      <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-snug">{note.comment}</p>
      {note.replies?.length ? (
        <ul className="mt-2.5 space-y-2 border-t border-navy-900/10 pt-2.5">
          {note.replies.map((r, i) => (
            <li key={i} className="text-[13.5px] leading-snug">
              <span className="font-semibold">{r.author}</span>
              {r.admin ? <span className="ml-1 text-[11.5px] text-navy-900/50">AngelCheck</span> : null}
              <span className="ml-1 text-[11.5px] text-navy-900/45">{ago(r.at)}</span>
              <p className="whitespace-pre-wrap">{r.text}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="mt-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (reply.trim()) act("reply", { text: reply.trim() });
        }}
      >
        <textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply…" className={`${field} resize-y`} />
        {err ? <p className="mt-1.5 text-[13px] text-[#9b1c1f]">{err}</p> : null}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {admin ? (
            <>
              <button type="button" disabled={busy} onClick={() => (sure ? act("delete") : setSure(true))} className={`${btn} text-[#9b1c1f] hover:bg-[#fde3e3]`}>
                {sure ? "Yes, delete" : "Delete"}
              </button>
              <button type="button" disabled={busy} onClick={() => act(note.status === "done" ? "reopen" : "done")} className={`${btn} ${note.status === "done" ? "border border-navy-900/15" : "bg-lime-500 text-navy-900 hover:bg-lime-400"}`}>
                {note.status === "done" ? "Reopen" : "✓ Mark done"}
              </button>
            </>
          ) : null}
          <button disabled={busy || !reply.trim()} className={`${btn} bg-navy-800 text-white hover:bg-navy-700`}>
            Reply
          </button>
        </div>
      </form>
    </Popover>
  );
}

