"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Icon, iconNames, type IconName } from "@/components/Icon";
import { blankOf, templateOf } from "@/lib/cms/merge";
import { choices, fieldKind, fieldLabel, itemTitle, sitePaths } from "@/lib/cms/schema";
import type { CmsRevision } from "@/lib/db";
import { resetSection, restoreRevision, saveSection, sectionHistory, startFileUpload, type SaveResult } from "../actions";
import { MediaLibrary } from "./MediaLibrary";

type Json = unknown;
type Obj = Record<string, Json>;
const isObj = (v: Json): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const same = (a: Json, b: Json) => JSON.stringify(a) === JSON.stringify(b);

declare global {
  interface Window {
    __acDirty?: boolean;
  }
}

type Ctx = { focus: string | null; pickImage: (onPick: (url: string) => void) => void };

export function SectionEditor({
  sectionKey,
  title,
  help,
  def,
  value,
  hidden: hiddenInit,
  canHide,
  edited,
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
  viewHref: string;
  focus: string | null;
}) {
  const [saved, setSaved] = useState({ value, hidden: hiddenInit, at: edited });
  const [draft, setDraft] = useState<Json>(() => structuredClone(value));
  const [hidden, setHidden] = useState(hiddenInit);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [confirmReset, setConfirmReset] = useState(false);
  const [history, setHistory] = useState<CmsRevision[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [picker, setPicker] = useState<((url: string) => void) | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const dirty = !same(draft, saved.value) || hidden !== saved.hidden;
  const changedFromDefault = !same(saved.value, def) || saved.hidden;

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

  const after = (res: SaveResult, okText: string) => {
    if (!res.ok) return setMsg({ tone: "error", text: res.error });
    setSaved({ value: res.value, hidden: res.hidden, at: res.savedAt });
    setDraft(structuredClone(res.value));
    setHidden(res.hidden);
    setMsg({ tone: "ok", text: okText });
    setPreviewKey((k) => k + 1);
    if (showHistory) sectionHistory(sectionKey).then(setHistory);
  };

  const save = () => start(async () => after(await saveSection(sectionKey, draft, hidden), hidden ? "Saved. This section is hidden on the website." : "Saved. The website is updated."));

  // Ctrl/Cmd + S saves.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ctx: Ctx = useMemo(() => ({ focus, pickImage: (fn) => setPicker(() => fn) }), [focus]);

  return (
    <div className={preview ? "grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}>
      <div className="min-w-0">
        <div className="rounded-[1.25rem] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[22px] font-semibold text-navy-900">{title}</h2>
              {help ? <p className="mt-1 max-w-2xl text-[14.5px] text-navy-900/60">{help}</p> : null}
              <p className="mt-2 text-[12.5px] text-navy-900/50">
                {saved.at ? `Last saved ${new Date(saved.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : "Showing the original wording"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canHide ? (
                <label className="flex cursor-pointer items-center gap-2 rounded-full bg-mist px-3 py-2 text-[13.5px] font-semibold text-navy-900">
                  <input type="checkbox" className="peer sr-only" checked={!hidden} onChange={(e) => setHidden(!e.target.checked)} />
                  <span className="relative h-5 w-9 rounded-full bg-navy-900/25 transition after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:bg-lime-500 peer-checked:after:translate-x-4" />
                  {hidden ? "Hidden on website" : "Shown on website"}
                </label>
              ) : null}
              <a href={viewHref} target="_blank" rel="noreferrer" className="rounded-full border border-navy-900/15 px-4 py-2 text-[13.5px] font-semibold text-navy-900 hover:border-navy-900/40">
                View on site ↗
              </a>
              <button type="button" onClick={() => setPreview(!preview)} className="hidden rounded-full border border-navy-900/15 px-4 py-2 text-[13.5px] font-semibold text-navy-900 hover:border-navy-900/40 xl:inline-flex">
                {preview ? "Hide preview" : "Live preview"}
              </button>
            </div>
          </div>
          {hidden ? (
            <p className="mt-4 rounded-xl bg-navy-900 px-4 py-2.5 text-[13.5px] text-white">
              This section is switched off{dirty ? " (after you save)" : ""}. Visitors won’t see it. Your text is kept, so you can switch it back on at any time.
            </p>
          ) : null}
          <button type="button" onClick={() => setShowGuide(!showGuide)} className="mt-4 text-[13px] font-semibold text-navy-700 underline">
            {showGuide ? "Hide writing tips" : "Writing tips: bold text, links and new lines"}
          </button>
          {showGuide ? (
            <div className="mt-2 grid gap-2 rounded-2xl bg-mist p-4 text-[13.5px] text-navy-900/80 sm:grid-cols-3">
              <p><code className="rounded bg-white px-1">**important**</code> makes text <strong>bold</strong>.</p>
              <p><code className="rounded bg-white px-1">[Contact us](/contact)</code> makes a link. Phone: <code className="rounded bg-white px-1">[999](tel:999)</code></p>
              <p>Press Enter in a box for a new line. Words in <code className="rounded bg-white px-1">{"{curly}"}</code> brackets are filled in automatically; keep them.</p>
            </div>
          ) : null}
        </div>

        <div className="mt-4 space-y-4 pb-28">
          <Node k="" def={def} val={draft} path="" onChange={setDraft} ctx={ctx} top />
        </div>

        <div className="sticky bottom-0 z-30 -mx-4 border-t border-navy-900/10 bg-mist/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!dirty || pending} onClick={save} className="rounded-full bg-navy-800 px-6 py-3 text-[14.5px] font-semibold text-white hover:bg-navy-700 disabled:opacity-40">
              {pending ? "Saving…" : dirty ? "Save changes" : "Saved"}
            </button>
            {dirty ? (
              <button type="button" onClick={() => { setDraft(structuredClone(saved.value)); setHidden(saved.hidden); setMsg(null); }} className="rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-navy-900">
                Undo my changes
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setShowHistory(!showHistory);
                if (!showHistory) sectionHistory(sectionKey).then(setHistory);
              }}
              className="rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-navy-900"
            >
              History
            </button>
            {changedFromDefault ? (
              confirmReset ? (
                <span className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-[13.5px]">
                  Back to the original wording?
                  <button type="button" onClick={() => { setConfirmReset(false); start(async () => after(await resetSection(sectionKey), "Back to the original wording.")); }} className="rounded-full bg-[#b42318] px-3 py-1.5 font-semibold text-white">
                    Yes, reset
                  </button>
                  <button type="button" onClick={() => setConfirmReset(false)} className="rounded-full px-3 py-1.5 font-semibold">Cancel</button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmReset(true)} className="rounded-full px-4 py-3 text-[14px] font-medium text-navy-900/60 hover:text-[#b42318]">
                  Reset to original…
                </button>
              )
            ) : null}
            {msg ? <span className={`ml-auto text-[14px] font-semibold ${msg.tone === "ok" ? "text-navy-700" : "text-[#b42318]"}`} role="status">{msg.text}</span> : dirty ? <span className="ml-auto text-[13.5px] text-navy-900/55">Unsaved changes · Ctrl+S to save</span> : null}
          </div>
          {showHistory ? (
            <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl bg-white p-3">
              {history === null ? <p className="p-2 text-[14px] text-navy-900/60">Loading…</p> : null}
              {history?.length === 0 ? <p className="p-2 text-[14px] text-navy-900/60">No saved versions yet.</p> : null}
              <ul className="divide-y divide-navy-900/8">
                {history?.map((h, i) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 px-2 py-2.5 text-[14px]">
                    <span>
                      <strong>{new Date(h.saved_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</strong>
                      <span className="text-navy-900/55"> · {h.saved_by || "Someone"}{h.value === null ? " · reset to original" : h.hidden ? " · hidden" : ""}{i === 0 ? " · current" : ""}</span>
                    </span>
                    {i > 0 ? (
                      <button type="button" disabled={pending} onClick={() => start(async () => after(await restoreRevision(h.id), "Earlier version restored."))} className="rounded-full bg-mist px-3 py-1.5 text-[13px] font-semibold text-navy-900 hover:bg-lime-300">
                        Restore this version
                      </button>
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
          <div className="flex items-center justify-between border-b border-navy-900/8 px-4 py-2 text-[12.5px] text-navy-900/60">
            <span>Preview of {viewHref} (updates when you save)</span>
            <button type="button" onClick={() => setPreviewKey((k) => k + 1)} className="font-semibold text-navy-700 underline">Reload</button>
          </div>
          <iframe key={previewKey} src={viewHref} title="Website preview" className="h-full w-full" />
        </div>
      ) : null}

      {picker ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-3 sm:items-center" role="dialog" aria-modal aria-label="Choose an image" onClick={() => setPicker(null)}>
          <div className="max-h-[88svh] w-full max-w-4xl overflow-y-auto rounded-[1.5rem] bg-white p-5 sm:p-7" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[20px] font-semibold text-navy-900">Choose an image</h3>
              <button type="button" onClick={() => setPicker(null)} className="rounded-full bg-mist px-4 py-2 text-[14px] font-semibold">Close</button>
            </div>
            <MediaLibrary
              onPick={(url) => {
                picker(url);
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

function ItemTools({ i, n, onMove, onCopy, onRemove }: { i: number; n: number; onMove: (to: number) => void; onCopy?: () => void; onRemove: () => void }) {
  const b = "grid h-8 min-w-8 place-items-center rounded-full bg-mist px-2 text-[13px] font-semibold text-navy-900 hover:bg-lime-300 disabled:opacity-30";
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button type="button" className={b} disabled={i === 0} onClick={() => onMove(i - 1)} aria-label="Move up" title="Move up">↑</button>
      <button type="button" className={b} disabled={i === n - 1} onClick={() => onMove(i + 1)} aria-label="Move down" title="Move down">↓</button>
      {onCopy ? <button type="button" className={b} onClick={onCopy} title="Duplicate">Copy</button> : null}
      <button type="button" className={`${b} hover:!bg-[#fde3e3] hover:text-[#b42318]`} onClick={onRemove} aria-label="Remove" title="Remove">✕</button>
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
  const shown = list.map((item, i) => ({ item, i })).filter(({ item }) => !q || JSON.stringify(item).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-2.5">
      {list.length > 6 ? (
        <div className="flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${fieldLabel(k).toLowerCase() || "items"}…`} className="field !w-72 !max-w-full !py-2" />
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
              <span className="ml-auto shrink-0 text-[12.5px] text-navy-900/45">{open[i] ? "Close" : "Edit"}</span>
            </button>
            <ItemTools
              i={i}
              n={list.length}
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
    return wrap(<input id={id} value={str} readOnly className="field !bg-mist !py-2.5 text-navy-900/60" />, <p className="mt-1 text-[12px] text-navy-900/50">Fixed so existing links keep working.</p>);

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

  if (kind === "image")
    return wrap(
      <div className="flex flex-wrap items-start gap-3">
        <div className="h-24 w-36 shrink-0 overflow-hidden rounded-xl bg-mist">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {str ? <img src={str} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-[12px] text-navy-900/45">No image</span>}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <button type="button" onClick={() => ctx.pickImage((url) => onChange(url))} className="rounded-full bg-navy-800 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-navy-700">
            {str ? "Change image" : "Choose image"}
          </button>
          <input id={id} value={str} onChange={(e) => onChange(e.target.value)} className="field !py-2 !text-[14px] text-navy-900/70" aria-label="Image address" />
          <p className="text-[12px] text-navy-900/50">Upload or pick with the button. Images from other websites can’t be used.</p>
        </div>
      </div>,
    );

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
    setBusy("Starting upload…");
    try {
      const t = await startFileUpload(kind, file.name, file.size);
      if (!t.ok) throw new Error(t.error);
      setBusy(isVideo ? "Uploading film… this can take a minute" : "Uploading…");
      if (t.mode === "direct") {
        const body = new FormData();
        body.append("cacheControl", "31536000");
        body.append("", file);
        const r = await fetch(t.uploadUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "Upload failed. Please try again.");
        onChange(t.url);
      } else {
        const r = await fetch(`/api/admin/upload?name=${encodeURIComponent(t.name)}`, { method: "POST", body: file });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Upload failed.");
        onChange(j.url);
      }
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
      <p className="text-[12px] text-navy-900/50">
        {isVideo ? "MP4 or WebM, up to 50 MB. Compress a 60 second film to about 1080p first." : "A WebVTT (.vtt) file. Most video editors and captioning tools can export one."}
      </p>
    </div>
  );
}
