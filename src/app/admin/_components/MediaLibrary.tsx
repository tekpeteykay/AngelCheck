"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { MediaItem } from "@/lib/db";
import { listImages, removeImage, uploadImage } from "../actions";
import { prepareImage } from "./upload";

const siteImages = [
  "/images/hero-1.jpg", "/images/hero-2.jpg", "/images/hero-3.jpg", "/images/card-about.jpg", "/images/card-offer.jpg", "/images/card-welfare.jpg",
  "/images/service-visits.jpg", "/images/service-companionship.jpg", "/images/service-welfare.jpg", "/images/service-independent.jpg",
  "/images/service-international.jpg", "/images/service-organisations.jpg", "/images/about.jpg", "/images/careers.jpg", "/images/trust.jpg",
];

function kb(n: number) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function UploadButton({ onUploaded, className = "" }: { onUploaded: (item: MediaItem) => void; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={className}>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple
        className="sr-only"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          setError(null);
          for (const f of files) {
            const fd = new FormData();
            fd.set("file", await prepareImage(f));
            const res = await uploadImage(fd);
            if (res.ok) onUploaded(res.item);
            else setError(res.error);
          }
          setBusy(false);
        }}
      />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="inline-flex items-center gap-2 rounded-full bg-lime-500 px-5 py-2.5 text-[14px] font-semibold text-navy-900 hover:bg-lime-400 disabled:opacity-60">
        {busy ? "Uploading…" : "Upload images"}
      </button>
      {error ? <p className="mt-2 text-[13.5px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}

/** Grid of uploaded and built-in images. With onPick it works as a picker. */
export function MediaLibrary({ initial, onPick }: { initial?: MediaItem[]; onPick?: (url: string) => void }) {
  const [items, setItems] = useState<MediaItem[] | null>(initial ?? null);
  const [copied, setCopied] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    if (!initial) listImages().then(setItems);
  }, [initial]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-navy-900/60">Large photos are resized automatically. Landscape photos around 2000px wide work best.</p>
        <UploadButton onUploaded={(item) => setItems((list) => [item, ...(list ?? [])])} />
      </div>
      <h3 className="mt-6 text-[13px] font-semibold uppercase tracking-[0.12em] text-navy-900/50">Your uploads</h3>
      {items === null ? <p className="mt-3 text-[14px] text-navy-900/60">Loading…</p> : null}
      {items?.length === 0 ? <p className="mt-3 text-[14px] text-navy-900/60">No uploads yet.</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items?.map((m) => (
          <figure key={m.name} className="overflow-hidden rounded-2xl bg-mist">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            <figcaption className="space-y-2 p-3">
              <p className="truncate text-[12.5px] text-navy-900/70" title={m.name}>{m.name} · {kb(m.size)}</p>
              <div className="flex flex-wrap gap-1.5">
                {onPick ? (
                  <button type="button" onClick={() => onPick(m.url)} className="rounded-full bg-navy-800 px-3 py-1.5 text-[12.5px] font-semibold text-white">Use this</button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(m.url);
                      setCopied(m.name);
                      setTimeout(() => setCopied(null), 1500);
                    }}
                    className="rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-navy-900"
                  >
                    {copied === m.name ? "Copied" : "Copy link"}
                  </button>
                )}
                {confirm === m.name ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        start(async () => {
                          await removeImage(m.name);
                          setItems((list) => (list ?? []).filter((x) => x.name !== m.name));
                          setConfirm(null);
                        })
                      }
                      className="rounded-full bg-[#b42318] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      Delete
                    </button>
                    <button type="button" onClick={() => setConfirm(null)} className="rounded-full bg-white px-3 py-1.5 text-[12.5px]">Keep</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirm(m.name)} className="rounded-full px-3 py-1.5 text-[12.5px] text-navy-900/60 hover:text-[#b42318]">Delete…</button>
                )}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
      <h3 className="mt-8 text-[13px] font-semibold uppercase tracking-[0.12em] text-navy-900/50">Photos already on the website</h3>
      <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {siteImages.map((src) => (
          <figure key={src} className="overflow-hidden rounded-2xl bg-mist">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            {onPick ? (
              <button type="button" onClick={() => onPick(src)} className="w-full py-2 text-[12.5px] font-semibold text-navy-900 hover:bg-lime-300">Use this</button>
            ) : (
              <p className="truncate p-2 text-[11.5px] text-navy-900/60">{src}</p>
            )}
          </figure>
        ))}
      </div>
    </div>
  );
}
