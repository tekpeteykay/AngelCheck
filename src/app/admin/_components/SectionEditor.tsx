"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Icon, iconNames, type IconName } from "@/components/Icon";
import { blankOf, mergeValue, templateOf } from "@/lib/cms/merge";
import { mediaKind, type MediaKind } from "@/lib/media-kind";
import { choices, fieldKind, fieldLabel, imageOnly, itemTitle, sitePaths } from "@/lib/cms/schema";
import type { CmsRevision } from "@/lib/db";
import { discardDraft, resetSection, restoreRevision, saveDraft, saveSection, sectionHistory, startFileUpload, type SaveResult } from "../actions";
import { MediaLibrary, MediaThumb } from "./MediaLibrary";
import { uploadLargeFile } from "./upload";

type Json = unknown;
type Obj = Record<string, Json>;
const isObj = (v: Json): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const same = (a: Json, b: Json) => JSON.stringify(a) === JSON.stringify(b);

declare global {
  interface Window {
    __acDirty?: boolean;
  }
}

type Ctx = { focus: string | null; pickImage: (onPick: (url: string) => void, only?: MediaKind[]) => void };
type Snap = { v: Json; h: boolean };
type Stored = { value: Json; hidden: boolean; at: string | null };

const when = (at: string) => new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
const typing = (el: Element | null) => !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

export function SectionEditor({
  sectionKey,
  title,
  help,
  def,
  value,
  hidden: hiddenInit,
  canHide,
  edited,
  draft: draftInit,
  viewHref,
  focus,
}: {
  sectionKey: string;
  title: string;
  help: string | null;
  def: Json;
  value: Json;
  hidden: boolean;
  canHide: boolean;
  edited: string | null;
  draft: { value: Json; hidden: boolean; at: string; by: string | null } | null;
  viewHref: string;
  focus: string | null;
}) {
  // What the website shows now, and the saved draft (if any) waiting to be published.
  const [live, setLive] = useState<Stored>({ value, hidden: hiddenInit, at: edited });
  const [savedDraft, setSavedDraft] = useState<Stored | null>(draftInit ? { value: draftInit.value, hidden: draftInit.hidden, at: draftInit.at } : null);
  const start0 = draftInit ?? { value, hidden: hiddenInit };
  const [work, setWork] = useState<Json>(() => structuredClone(start0.value));
  const [hidden, setHiddenState] = useState(start0.hidden);
  const [past, setPast] = useState<Snap[]>([]);
  const [future, setFuture] = useState<Snap[]>([]);
  const lastPush = useRef(0);
  const [lastPublish, setLastPublish] = useState<Stored | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [confirmReset, setConfirmReset] = useState(false);
  const [history, setHistory] = useState<CmsRevision[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [picker, setPicker] = useState<{ fn: (url: string) => void; only?: MediaKind[] } | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const base = savedDraft ?? live;
  const dirty = !same(work, base.value) || hidden !== base.hidden;
  const differsFromLive = !same(work, live.value) || hidden !== live.hidden;
  const changedFromDefault = !same(live.value, def) || live.hidden;

  /** Every change goes through here so it can be undone. Quick typing counts as one step. */
  const record = (next: Snap) => {
    const now = Date.now();
    if (now - lastPush.current > 800) {
      setPast((p) => [...p.slice(-99), { v: work, h: hidden }]);
      lastPush.current = now;
    }
    setFuture([]);
    setWork(next.v);
    setHiddenState(next.h);
    setMsg(null);
  };
  const change = (v: Json) => record({ v, h: hidden });
  const setHidden = (h: boolean) => {
    lastPush.current = 0;
    record({ v: work, h });
  };
  const jumpTo = (snap: Snap) => {
    lastPush.current = 0;
    record({ v: structuredClone(snap.v), h: snap.h });
  };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture((f) => [{ v: work, h: hidden }, ...f]);
    setWork(prev.v);
    setHiddenState(prev.h);
    lastPush.current = 0;
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast((p) => [...p, { v: work, h: hidden }]);
    setWork(next.v);
    setHiddenState(next.h);
    lastPush.current = 0;
  };

  useEffect(() => {
    window.__acDirty = dirty;
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.__acDirty = false;
    };
  }, [dirty]);

  useEffect(() => {
    if (!focus) return;
    const el = document.getElementById(`f-${focus}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("ring-4", "ring-lime-400");
    (el.querySelector("input,textarea,select") as HTMLElement | null)?.focus({ preventScroll: true });
    const t = setTimeout(() => el.classList.remove("ring-4", "ring-lime-400"), 2600);
    return () => clearTimeout(t);
  }, [focus]);

  const refreshHistory = () => {
    if (showHistory) sectionHistory(sectionKey).then(setHistory);
  };

  const saveAsDraft = () =>
    start(async () => {
      const res = await saveDraft(sectionKey, work, hidden);
      if (!res.ok) return setMsg({ tone: "error", text: res.error });
      setSavedDraft({ value: res.value, hidden: res.hidden, at: res.savedAt });
      setWork(structuredClone(res.value));
      setMsg({ tone: "ok", text: "Draft saved. It isn’t on the website until you publish." });
      setPreviewKey((k) => k + 1);
    });

  const afterPublish = (res: SaveResult, okText: string, keepUndo = true) => {
    if (!res.ok) return setMsg({ tone: "error", text: res.error });
    if (keepUndo) setLastPublish(live);
    setLive({ value: res.value, hidden: res.hidden, at: res.savedAt });
    setSavedDraft(null);
    setWork(structuredClone(res.value));
    setHiddenState(res.hidden);
    setMsg({ tone: "ok", text: okText });
    setPreviewKey((k) => k + 1);
    refreshHistory();
  };

  const publish = () => start(async () => afterPublish(await saveSection(sectionKey, work, hidden), hidden ? "Published. This section is hidden on the website." : "Published. The website is updated."));

  const undoPublish = () => {
    const prev = lastPublish;
    if (!prev) return;
    start(async () => {
      afterPublish(await saveSection(sectionKey, prev.value, prev.hidden), "Publish undone. The website shows the earlier version again.", false);
      setLastPublish(null);
    });
  };

  const discard = () =>
    start(async () => {
      await discardDraft(sectionKey);
      setSavedDraft(null);
      jumpTo({ v: live.value, h: live.hidden });
      setMsg({ tone: "ok", text: "Draft thrown away. Showing what’s on the website." });
      setPreviewKey((k) => k + 1);
    });

  // Ctrl/Cmd + S saves a draft. Ctrl+Z / Ctrl+Shift+Z undo and redo (outside text boxes, which have their own).
  const keys = useRef({ saveAsDraft, undo, redo, dirty });
  useEffect(() => {
    keys.current = { saveAsDraft, undo, redo, dirty };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === "s") {
        e.preventDefault();
        if (keys.current.dirty) keys.current.saveAsDraft();
      } else if ((k === "z" || k === "y") && !typing(document.activeElement)) {
        e.preventDefault();
        if (k === "y" || e.shiftKey) keys.current.redo();
        else keys.current.undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ctx: Ctx = useMemo(() => ({ focus, pickImage: (fn, only) => setPicker({ fn, only }) }), [focus]);
  const previewHref = `/api/admin/preview?path=${encodeURIComponent(viewHref)}`;
  const status = dirty
    ? "Unsaved changes · Ctrl+S saves a draft"
    : savedDraft
      ? `Draft saved ${when(savedDraft.at!)} · not published yet`
      : live.at
        ? `Published ${when(live.at)}`
        : "Showing the original wording";
  const tool = "cursor-pointer rounded-full bg-white px-4 py-3 text-[14px] font-semibold text-navy-900 hover:bg-lime-300 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white";

  return (
    <div className={preview ? "grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}>
      <div className="min-w-0">
        <div className="rounded-[1.25rem] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-2 text-[22px] font-semibold text-navy-900">
                {title}
                {savedDraft || differsFromLive ? <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11.5px] font-bold uppercase tracking-wide text-lime-400">Draft</span> : null}
              </h2>
              {help ? <p className="mt-1 max-w-2xl text-[14.5px] text-navy-900/70">{help}</p> : null}
              <p className="mt-2 text-[12.5px] text-navy-900/65">{status}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canHide ? (
                <label className="flex cursor-pointer items-center gap-2 rounded-full bg-mist px-3 py-2 text-[13.5px] font-semibold text-navy-900">
                  <input type="checkbox" className="peer sr-only" checked={!hidden} onChange={(e) => setHidden(!e.target.checked)} />
                  <span className="relative h-5 w-9 rounded-full bg-navy-900/25 transition after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:bg-lime-500 peer-checked:after:translate-x-4" />
                  {hidden ? "Hidden on website" : "Shown on website"}
                </label>
              ) : null}
              <a href={savedDraft ? previewHref : viewHref} target="_blank" rel="noreferrer" className="rounded-full border border-navy-900/15 px-4 py-2 text-[13.5px] font-semibold text-navy-900 hover:border-navy-900/40">
                {savedDraft ? "Preview draft ↗" : "View on site ↗"}
              </a>
              <button type="button" onClick={() => setPreview(!preview)} className="hidden cursor-pointer rounded-full border border-navy-900/15 px-4 py-2 text-[13.5px] font-semibold text-navy-900 hover:border-navy-900/40 xl:inline-flex">
                {preview ? "Hide preview" : "Side preview"}
              </button>
            </div>
          </div>
          {hidden ? (
            <p className="mt-4 rounded-xl bg-navy-900 px-4 py-2.5 text-[13.5px] text-white">
              This section is switched off{!same(hidden, live.hidden) ? " (after you publish)" : ""}. Visitors won’t see it. Your text is kept, so you can switch it back on at any time.
            </p>
          ) : null}
          <button type="button" onClick={() => setShowGuide(!showGuide)} className="mt-4 cursor-pointer text-[13px] font-semibold text-navy-700 underline">
            {showGuide ? "Hide tips" : "Tips: drafts, undo, bold text, links and new lines"}
          </button>
          {showGuide ? (
            <div className="mt-2 grid gap-2 rounded-2xl bg-mist p-4 text-[13.5px] text-navy-900/80 sm:grid-cols-2 xl:grid-cols-4">
              <p><strong>Save draft</strong> keeps your work without changing the website. <strong>Publish</strong> puts it live. Preview shows drafts only to you.</p>
              <p><strong>Undo / Redo</strong> step back through your changes, including deleted items. After publishing, <strong>Undo publish</strong> puts the old version back.</p>
              <p><code className="rounded bg-white px-1">**important**</code> makes text <strong>bold</strong>. <code className="rounded bg-white px-1">[Contact us](/contact)</code> makes a link.</p>
              <p>Press Enter in a box for a new line. Words in <code className="rounded bg-white px-1">{"{curly}"}</code> brackets are filled in automatically; keep them.</p>
            </div>
          ) : null}
        </div>

        <div className="mt-4 space-y-4 pb-28">
          <Node k="" def={def} val={work} path="" onChange={change} ctx={ctx} top />
        </div>

        <div className="sticky bottom-0 z-30 -mx-4 border-t border-navy-900/10 bg-mist/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!past.length || pending} onClick={undo} className={`${tool} !px-3.5`} title="Undo (Ctrl+Z)" aria-label="Undo">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden><path d="M8 5 4 9l4 4M4.5 9H12a4 4 0 0 1 0 8h-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" disabled={!future.length || pending} onClick={redo} className={`${tool} !px-3.5`} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden><path d="m12 5 4 4-4 4M15.5 9H8a4 4 0 0 0 0 8h2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" disabled={!dirty || pending} onClick={saveAsDraft} className={tool}>
              {pending ? "Saving…" : dirty ? "Save draft" : savedDraft ? "Draft saved" : "Save draft"}
            </button>
            <button type="button" disabled={(!differsFromLive && !savedDraft) || pending} onClick={publish} className="cursor-pointer rounded-full bg-navy-800 px-6 py-3 text-[14.5px] font-semibold text-white hover:bg-navy-700 disabled:cursor-default disabled:opacity-40">
              {differsFromLive || savedDraft ? "Publish" : "Published"}
            </button>
            {lastPublish && !dirty && !savedDraft ? (
              <button type="button" disabled={pending} onClick={undoPublish} className={tool}>Undo publish</button>
            ) : null}
            {dirty ? (
              <button type="button" onClick={() => jumpTo({ v: base.value, h: base.hidden })} className="cursor-pointer rounded-full px-4 py-3 text-[14px] font-medium text-navy-900/75 hover:text-navy-900">
                {savedDraft ? "Back to saved draft" : "Cancel changes"}
              </button>
            ) : null}
            {savedDraft ? (
              <button type="button" disabled={pending} onClick={discard} className="cursor-pointer rounded-full px-4 py-3 text-[14px] font-medium text-navy-900/75 hover:text-[#b42318]">
                Discard draft
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setShowHistory(!showHistory);
                if (!showHistory) sectionHistory(sectionKey).then(setHistory);
              }}
              className="cursor-pointer rounded-full px-4 py-3 text-[14px] font-medium text-navy-900/75 hover:text-navy-900"
            >
              History
            </button>
            {changedFromDefault ? (
              confirmReset ? (
                <span className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-[13.5px]">
                  Back to the original wording?
                  <button type="button" onClick={() => { setConfirmReset(false); start(async () => afterPublish(await resetSection(sectionKey), "Back to the original wording.")); }} className="cursor-pointer rounded-full bg-[#b42318] px-3 py-1.5 font-semibold text-white">
                    Yes, reset
                  </button>
                  <button type="button" onClick={() => setConfirmReset(false)} className="cursor-pointer rounded-full px-3 py-1.5 font-semibold">Cancel</button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmReset(true)} className="cursor-pointer rounded-full px-4 py-3 text-[14px] font-medium text-navy-900/70 hover:text-[#b42318]">
                  Reset to original…
                </button>
              )
            ) : null}
            {msg ? <span className={`ml-auto text-[14px] font-semibold ${msg.tone === "ok" ? "text-navy-700" : "text-[#b42318]"}`} role="status">{msg.text}</span> : null}
          </div>
          {showHistory ? (
            <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl bg-white p-3">
              <p className="px-2 pb-2 text-[12.5px] text-navy-900/65">Published versions. “Load into editor” brings one back as a draft so you can check it before publishing.</p>
              {history === null ? <p className="p-2 text-[14px] text-navy-900/70">Loading…</p> : null}
              {history?.length === 0 ? <p className="p-2 text-[14px] text-navy-900/70">No published versions yet.</p> : null}
              <ul className="divide-y divide-navy-900/8">
                {history?.map((h, i) => (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-2 py-2.5 text-[14px]">
                    <span>
                      <strong>{when(h.saved_at)}</strong>
                      <span className="text-navy-900/65"> · {h.saved_by || "Someone"}{h.value === null ? " · reset to original" : h.hidden ? " · hidden" : ""}{i === 0 ? " · on the website now" : ""}</span>
                    </span>
                    {i > 0 ? (
                      <span className="flex gap-1.5">
                        <button type="button" disabled={pending} onClick={() => { jumpTo({ v: h.value === null ? def : mergeValue(def, h.value), h: h.value === null ? false : h.hidden }); setMsg({ tone: "ok", text: "Earlier version loaded. Save draft or Publish to keep it." }); }} className="cursor-pointer rounded-full bg-mist px-3 py-1.5 text-[13px] font-semibold text-navy-900 hover:bg-lime-300">
                          Load into editor
                        </button>
                        <button type="button" disabled={pending} onClick={() => start(async () => afterPublish(await restoreRevision(h.id), "Earlier version published."))} className="cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-semibold text-navy-900/75 hover:text-navy-900">
                          Publish it now
                        </button>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {preview ? (
        <div className="sticky top-6 hidden h-[calc(100svh-3rem)] overflow-hidden rounded-[1.25rem] bg-white 2xl:block">
          <div className="flex items-center justify-between border-b border-navy-900/8 px-4 py-2 text-[12.5px] text-navy-900/70">
            <span>Preview of {viewHref} with your drafts (updates when you save a draft or publish)</span>
            <button type="button" onClick={() => setPreviewKey((k) => k + 1)} className="cursor-pointer font-semibold text-navy-700 underline">Reload</button>
          </div>
          <iframe key={previewKey} src={previewHref} title="Website preview" className="h-full w-full" />
        </div>
      ) : null}

      {picker ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-3 sm:items-center" role="dialog" aria-modal aria-label="Choose a picture or video" onClick={() => setPicker(null)}>
          <div className="max-h-[88svh] w-full max-w-4xl overflow-y-auto rounded-[1.5rem] bg-white p-5 sm:p-7" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[20px] font-semibold text-navy-900">{picker.only && !picker.only.includes("video") ? "Choose an image" : "Choose a photo, GIF or video"}</h3>
              <button type="button" onClick={() => setPicker(null)} className="cursor-pointer rounded-full bg-mist px-4 py-2 text-[14px] font-semibold">Close</button>
            </div>
            <MediaLibrary
              only={picker.only}
              onPick={(url) => {
                picker.fn(url);
                setPicker(null);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------- recursive field rendering ----------

function Node({ k, def, val, path, onChange, ctx, top = false }: { k: string; def: Json; val: Json; path: string; onChange: (v: Json) => void; ctx: Ctx; top?: boolean }) {
  const join = (key: string | number) => (path ? `${path}.${key}` : String(key));

  if (isObj(def)) {
    const obj = isObj(val) ? val : (blankOf(def) as Obj);
    const keys = Object.keys(def);
    const isButton = keys.length === 2 && keys.includes("text") && keys.includes("href");
    const body = (
      <div className={isButton ? "grid gap-3 sm:grid-cols-2" : "space-y-4"}>
        {keys.map((key) => (
          <Node key={key} k={key} def={def[key]} val={obj[key]} path={join(key)} onChange={(v) => onChange({ ...obj, [key]: v })} ctx={ctx} />
        ))}
      </div>
    );
    if (top) return <div className="rounded-[1.25rem] bg-white p-5 sm:p-6">{body}</div>;
    return (
      <fieldset id={`f-${path}`} className="rounded-2xl border border-navy-900/10 p-4 transition">
        <legend className="px-1.5 text-[13px] font-semibold text-navy-900">{fieldLabel(k)}</legend>
        {body}
      </fieldset>
    );
  }

  if (Array.isArray(def)) {
    const list = Array.isArray(val) ? val : [];
    const tpl = templateOf(def);
    const content =
      tpl === undefined || typeof tpl === "string" ? (
        <StringList list={list as string[]} path={path} k={k} onChange={onChange} />
      ) : (
        <Repeater list={list} tpl={tpl} path={path} k={k} onChange={onChange} ctx={ctx} />
      );
    if (top) return <div className="rounded-[1.25rem] bg-white p-5 sm:p-6">{content}</div>;
    return (
      <div id={`f-${path}`} className="rounded-2xl transition">
        <p className="mb-2 text-[13px] font-semibold text-navy-900">{fieldLabel(k)}</p>
        {content}
      </div>
    );
  }

  return <Leaf k={k} def={def} val={val} path={path} onChange={onChange} ctx={ctx} />;
}

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

function ItemTools({ i, n, onMove, onCopy, onRemove, canMove = true }: { i: number; n: number; onMove: (to: number) => void; onCopy?: () => void; onRemove: () => void; canMove?: boolean }) {
  const b = "grid h-8 min-w-8 cursor-pointer place-items-center rounded-full bg-mist px-2 text-[13px] font-semibold text-navy-900 hover:bg-lime-300 disabled:opacity-30";
  return (
    <span className="flex shrink-0 items-center gap-1">
      {canMove ? (
        <>
          <button type="button" className={b} disabled={i === 0} onClick={() => onMove(i - 1)} aria-label="Move up" title="Move up">↑</button>
          <button type="button" className={b} disabled={i === n - 1} onClick={() => onMove(i + 1)} aria-label="Move down" title="Move down">↓</button>
        </>
      ) : null}
      {onCopy ? <button type="button" className={b} onClick={onCopy} title="Duplicate">Copy</button> : null}
      <button type="button" className={`${b} hover:!bg-[#fde3e3] hover:text-[#b42318]`} onClick={onRemove} aria-label="Delete" title="Delete (Undo brings it back)">✕</button>
    </span>
  );
}

function StringList({ list, path, k, onChange }: { list: string[]; path: string; k: string; onChange: (v: Json) => void }) {
  const long = list.some((s) => s.length > 70) || /paragraph|points|positioning/i.test(k);
  return (
    <div className="space-y-2">
      {list.map((s, i) => (
        <div key={i} id={`f-${path ? `${path}.` : ""}${i}`} className="flex items-start gap-2 rounded-xl transition">
          <span className="mt-3 w-6 shrink-0 text-right text-[12px] font-semibold text-navy-900/40">{i + 1}</span>
          {long ? (
            <AutoText value={s} onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))} />
          ) : (
            <input value={s} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} className="field !py-2.5" />
          )}
          <span className="mt-1.5">
            <ItemTools i={i} n={list.length} onMove={(to) => onChange(move(list, i, to))} onRemove={() => onChange(list.filter((_, j) => j !== i))} />
          </span>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...list, ""])} className="ml-8 rounded-full border border-dashed border-navy-900/25 px-4 py-2 text-[13.5px] font-semibold text-navy-900 hover:border-navy-900/60">
        + Add {list.length ? "another" : "one"}
      </button>
    </div>
  );
}

function Repeater({ list, tpl, path, k, onChange, ctx }: { list: Json[]; tpl: Json; path: string; k: string; onChange: (v: Json) => void; ctx: Ctx }) {
  const join = (i: number) => (path ? `${path}.${i}` : String(i));
  const initiallyOpen = (i: number) => !!ctx.focus && (ctx.focus === join(i) || ctx.focus.startsWith(`${join(i)}.`));
  const [open, setOpen] = useState<Record<number, boolean>>(() => Object.fromEntries(list.map((_, i) => [i, initiallyOpen(i) || list.length === 1])));
  const [q, setQ] = useState("");
  const [az, setAz] = useState(false);
  const filtered = list.map((item, i) => ({ item, i })).filter(({ item }) => !q || JSON.stringify(item).toLowerCase().includes(q.toLowerCase()));
  const shown = az ? [...filtered].sort((a, b) => itemTitle(a.item, a.i).localeCompare(itemTitle(b.item, b.i), "en-GB", { numeric: true })) : filtered;

  return (
    <div className="space-y-2.5">
      {list.length > 4 ? (
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${fieldLabel(k).toLowerCase() || "items"}…`} className="field !w-72 !max-w-full !py-2" />
          <select value={az ? "az" : "site"} onChange={(e) => setAz(e.target.value === "az")} className="field !w-auto !py-2" aria-label="Sort the list">
            <option value="site">Order on website</option>
            <option value="az">A–Z (view only)</option>
          </select>
          <button type="button" onClick={() => setOpen(Object.fromEntries(list.map((_, i) => [i, true])))} className="text-[13px] font-semibold text-navy-700 underline">Open all</button>
          <button type="button" onClick={() => setOpen({})} className="text-[13px] font-semibold text-navy-700 underline">Close all</button>
        </div>
      ) : null}
      {shown.map(({ item, i }) => (
        <div key={i} id={`f-${join(i)}`} className="overflow-hidden rounded-2xl border border-navy-900/10 bg-white transition">
          <div className="flex items-center gap-2 px-3 py-2">
            <button type="button" onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left" aria-expanded={!!open[i]}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-900 text-[12px] font-bold text-lime-400">{i + 1}</span>
              <span className="truncate text-[15px] font-semibold text-navy-900">{itemTitle(item, i)}</span>
              <span className="ml-auto shrink-0 text-[12.5px] text-navy-900/65">{open[i] ? "Close" : "Edit"}</span>
            </button>
            <ItemTools
              i={i}
              n={list.length}
              canMove={!az && !q}
              onMove={(to) => {
                onChange(move(list, i, to));
                setOpen((o) => ({ ...o, [i]: !!o[to], [to]: !!o[i] }));
              }}
              onCopy={() => {
                const next = [...list];
                next.splice(i + 1, 0, structuredClone(item));
                onChange(next);
              }}
              onRemove={() => onChange(list.filter((_, j) => j !== i))}
            />
          </div>
          {open[i] ? (
            <div className="border-t border-navy-900/8 bg-mist/40 p-4">
              <Node k="" def={tpl} val={item} path={join(i)} onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))} ctx={ctx} top={false} />
            </div>
          ) : null}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          onChange([...list, blankOf(tpl)]);
          setOpen((o) => ({ ...o, [list.length]: true }));
        }}
        className="rounded-full border border-dashed border-navy-900/25 px-4 py-2 text-[13.5px] font-semibold text-navy-900 hover:border-navy-900/60"
      >
        + Add {list.length ? "another" : "one"}
      </button>
    </div>
  );
}

function AutoText({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(520, el.scrollHeight + 2)}px`;
  }, [value]);
  return <textarea id={id} ref={ref} value={value} rows={2} onChange={(e) => onChange(e.target.value)} className="field resize-y !py-2.5 leading-relaxed" />;
}

function Leaf({ k, def, val, path, onChange, ctx }: { k: string; def: Json; val: Json; path: string; onChange: (v: Json) => void; ctx: Ctx }) {
  const kind = fieldKind(k, def);
  const id = `in-${path}`;
  const label = (
    <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px] font-semibold text-navy-900">
      <span>{fieldLabel(k)}</span>
      {typeof val === "string" && (kind === "text" || kind === "textarea") && val.length > 0 ? <span className="font-normal text-navy-900/35">{val.length}</span> : null}
    </label>
  );
  const wrap = (children: React.ReactNode, extra?: React.ReactNode) => (
    <div id={`f-${path}`} className="rounded-xl transition">
      {label}
      {children}
      {extra}
    </div>
  );
  const str = typeof val === "string" ? val : val == null ? "" : String(val);

  if (kind === "boolean")
    return (
      <div id={`f-${path}`} className="rounded-xl transition">
        <label className="flex cursor-pointer items-center gap-3 text-[14px] font-semibold text-navy-900">
          <input id={id} type="checkbox" className="peer sr-only" checked={!!val} onChange={(e) => onChange(e.target.checked)} />
          <span className="relative h-6 w-11 rounded-full bg-navy-900/20 transition after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:bg-lime-500 peer-checked:after:translate-x-5" />
          {fieldLabel(k)}
        </label>
      </div>
    );

  if (kind === "number")
    return wrap(<input id={id} type="number" step="any" inputMode="decimal" value={typeof val === "number" ? val : ""} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} className="field !w-40 !py-2.5" />);

  if (kind === "readonly" && str)
    return wrap(<input id={id} value={str} readOnly className="field !bg-mist !py-2.5 text-navy-900/70" />, <p className="mt-1 text-[12px] text-navy-900/65">Fixed so existing links keep working.</p>);

  if (kind === "choice")
    return wrap(
      <select id={id} value={str} onChange={(e) => onChange(e.target.value)} className="field !w-72 !max-w-full !py-2.5">
        {!choices[k].includes(str) ? <option value={str}>{str || "Choose…"}</option> : null}
        {choices[k].map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>,
    );

  if (kind === "icon")
    return wrap(
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-navy-900 text-lime-400">
          {iconNames.includes(str as IconName) ? <Icon name={str as IconName} /> : null}
        </span>
        <select id={id} value={str} onChange={(e) => onChange(e.target.value)} className="field !w-60 !py-2.5">
          {!iconNames.includes(str as IconName) ? <option value={str}>{str || "None"}</option> : null}
          {iconNames.map((n) => (
            <option key={n} value={n}>{n.replace(/([A-Z])/g, " $1").toLowerCase()}</option>
          ))}
        </select>
      </div>,
    );

  if (kind === "image") {
    const stillOnly = imageOnly(k);
    const isVid = mediaKind(str) === "video";
    return wrap(
      <div className="flex flex-wrap items-start gap-3">
        <div className="relative h-24 w-36 shrink-0 overflow-hidden rounded-xl bg-mist">
          {str ? <MediaThumb src={str} className="h-full w-full" /> : <span className="grid h-full place-items-center text-[12px] text-navy-900/65">Nothing chosen</span>}
          {str && mediaKind(str) !== "image" ? <span className="absolute left-1.5 top-1.5 rounded-full bg-navy-900/85 px-2 py-0.5 text-[10.5px] font-semibold text-white">{isVid ? "Video" : "GIF"}</span> : null}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <button type="button" onClick={() => ctx.pickImage((url) => onChange(url), stillOnly ? ["image"] : undefined)} className="cursor-pointer rounded-full bg-navy-800 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-navy-700">
            {str ? "Change" : "Choose"} {stillOnly ? "image" : "photo, GIF or video"}
          </button>
          <input id={id} value={str} onChange={(e) => onChange(e.target.value)} className="field !py-2 !text-[14px] text-navy-900/70" aria-label="File address" />
          <p className="text-[12px] text-navy-900/65">
            {stillOnly ? "Upload or pick with the button. This spot needs a still image." : "Upload or pick with the button. Videos play silently on a loop, like a moving photo. Files from other websites can’t be used."}
          </p>
        </div>
      </div>,
    );
  }

  if (kind === "video" || kind === "captions") return wrap(<FileField id={id} kind={kind} value={str} onChange={onChange} />);

  if (kind === "link")
    return wrap(
      <>
        <input id={id} value={str} list="ac-site-paths" onChange={(e) => onChange(e.target.value)} placeholder="/contact or https://…" className="field !py-2.5" />
        <datalist id="ac-site-paths">
          {sitePaths.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </>,
    );

  if (kind === "textarea") return wrap(<AutoText id={id} value={str} onChange={onChange} />);

  return wrap(<input id={id} value={str} onChange={(e) => onChange(e.target.value)} className="field !py-2.5" />);
}

/** Upload field for a film (MP4/WebM) or a captions file (.vtt). Large films go straight to storage. */
function FileField({ id, kind, value, onChange }: { id: string; kind: "video" | "captions"; value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isVideo = kind === "video";

  async function upload(file: File) {
    setError(null);
    setBusy(isVideo ? "Uploading film… this can take a minute" : "Uploading…");
    try {
      onChange((await uploadLargeFile(kind, file, startFileUpload)).url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      {isVideo && value ? (
        <video src={value} controls preload="metadata" className="aspect-video w-full max-w-sm rounded-xl bg-navy-900" />
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-full bg-navy-800 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-navy-700">
          {busy ? busy : value ? (isVideo ? "Replace film" : "Replace captions") : isVideo ? "Upload film" : "Upload captions"}
          <input
            type="file"
            className="sr-only"
            disabled={!!busy}
            accept={isVideo ? "video/mp4,video/webm,.mp4,.webm" : ".vtt,text/vtt"}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) upload(f);
            }}
          />
        </label>
        {value ? (
          <button type="button" onClick={() => onChange("")} className="cursor-pointer rounded-full border border-navy-900/15 px-4 py-2 text-[13.5px] font-semibold text-navy-900/70 hover:border-navy-900/40">
            Remove
          </button>
        ) : null}
      </div>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className="field !py-2 !text-[14px] text-navy-900/70" aria-label={isVideo ? "Film address" : "Captions address"} />
      {error ? <p className="text-[13px] font-medium text-red-700">{error}</p> : null}
      <p className="text-[12px] text-navy-900/65">
        {isVideo ? "MP4 or WebM, up to 50 MB. Compress a 60 second film to about 1080p first." : "A WebVTT (.vtt) file. Most video editors and captioning tools can export one."}
      </p>
    </div>
  );
}
