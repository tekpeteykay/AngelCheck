"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { MediaItem } from "@/lib/db";
import { mediaKind, type MediaKind } from "@/lib/media-kind";
import { listImages, removeImage, startFileUpload, uploadImage } from "../actions";
import { prepareImage, uploadLargeFile } from "./upload";

const siteImages = [
  "/images/hero-1.jpg", "/images/hero-2.jpg", "/images/hero-3.jpg", "/images/card-about.jpg", "/images/card-offer.jpg", "/images/card-welfare.jpg",
  "/images/service-visits.jpg", "/images/service-companionship.jpg", "/images/service-welfare.jpg", "/images/service-independent.jpg",
  "/images/service-international.jpg", "/images/service-organisations.jpg", "/images/about.jpg", "/images/careers.jpg", "/images/trust.jpg",
];

function kb(n: number) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

const kindLabel: Record<MediaKind, string> = { image: "Photo", gif: "GIF", video: "Video" };

/** Small preview of any media file. Videos show their first frame and play on hover. */
export function MediaThumb({ src, className = "" }: { src: string; className?: string }) {
  if (mediaKind(src) === "video")
    return (
      <video
        src={src}
        muted
        loop
        playsInline
        preload="metadata"
        onMouseEnter={(e) => e.currentTarget.play().catch(() => undefined)}
        onMouseLeave={(e) => e.currentTarget.pause()}
        className={`object-cover ${className}`}
      />
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`object-cover ${className}`} loading="lazy" />;
}

/** Uploads photos, GIFs and short videos. Big photos are shrunk first; videos and big GIFs go straight to storage. */
export function UploadButton({ onUploaded, className = "" }: { onUploaded: (item: MediaItem) => void; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={className}>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,.mp4,.webm"
        multiple
        className="sr-only"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          setError(null);
          for (const [n, f] of files.entries()) {
            const video = /^video\//.test(f.type) || /\.(mp4|webm)$/i.test(f.name);
            const bigGif = f.type === "image/gif" && f.size > 3.5 * 1024 * 1024;
            setBusy(files.length > 1 ? `Uploading ${n + 1} of ${files.length}…` : video ? "Uploading video…" : "Uploading…");
            try {
              if (video || bigGif) {
                const r = await uploadLargeFile(video ? "video" : "gif", f, startFileUpload);
                onUploaded({ name: r.name, url: r.url, size: f.size, created_at: new Date().toISOString() });
              } else {
                const fd = new FormData();
                fd.set("file", await prepareImage(f));
                const res = await uploadImage(fd);
                if (res.ok) onUploaded(res.item);
                else setError(res.error);
              }
            } catch (err) {
              setError(err instanceof Error ? err.message : "Upload failed.");
            }
          }
          setBusy(null);
        }}
      />
      <button type="button" disabled={!!busy} onClick={() => input.current?.click()} className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-lime-500 px-5 py-2.5 text-[14px] font-semibold text-navy-900 hover:bg-lime-400 disabled:opacity-60">
        {busy ?? "Upload photos, GIFs or videos"}
      </button>
      {error ? <p className="mt-2 text-[13.5px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}

type Filter = "all" | MediaKind;
type Sort = "newest" | "oldest" | "name" | "size";

/** Grid of uploaded and built-in media. With onPick it works as a picker. */
export function MediaLibrary({ initial, onPick, only }: { initial?: MediaItem[]; onPick?: (url: string) => void; only?: MediaKind[] }) {
  const [items, setItems] = useState<MediaItem[] | null>(initial ?? null);
  const [copied, setCopied] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [q, setQ] = useState("");
  const [, start] = useTransition();

  useEffect(() => {
    if (!initial) listImages().then(setItems);
  }, [initial]);

  const allowed = (url: string) => !only || only.includes(mediaKind(url));
  const shown = useMemo(() => {
    const list = (items ?? []).filter((m) => allowed(m.url) && (filter === "all" || mediaKind(m.url) === filter) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));
    const by: Record<Sort, (a: MediaItem, b: MediaItem) => number> = {
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      oldest: (a, b) => a.created_at.localeCompare(b.created_at),
      name: (a, b) => a.name.localeCompare(b.name),
      size: (a, b) => b.size - a.size,
    };
    return [...list].sort(by[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, filter, sort, q, only]);
  const count = (k: Filter) => (items ?? []).filter((m) => allowed(m.url) && (k === "all" || mediaKind(m.url) === k)).length;
  const kinds: Filter[] = ["all", ...(["image", "gif", "video"] as MediaKind[]).filter((k) => !only || only.includes(k))];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[14px] text-navy-900/70">
          Photos are resized automatically (landscape around 2000px wide works best). Videos: MP4 or WebM up to 50 MB, ideally a short silent clip, as they play on a loop like a moving photo.
        </p>
        <UploadButton onUploaded={(item) => setItems((list) => [item, ...(list ?? [])])} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file name…" className="field !w-64 !max-w-full !rounded-full !py-2" aria-label="Search uploads" />
        {kinds.length > 2
          ? kinds.map((k) => (
              <button key={k} type="button" onClick={() => setFilter(k)} className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-medium ${filter === k ? "bg-navy-900 text-white" : "bg-mist text-navy-900/75"}`}>
                {k === "all" ? "All" : `${kindLabel[k]}s`} ({count(k)})
              </button>
            ))
          : null}
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field ml-auto !w-auto !rounded-full !py-2" aria-label="Sort uploads">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name A–Z</option>
          <option value="size">Largest first</option>
        </select>
      </div>

      <h3 className="mt-5 text-[13px] font-semibold uppercase tracking-[0.12em] text-navy-900/65">Your uploads</h3>
      {items === null ? <p className="mt-3 text-[14px] text-navy-900/70">Loading…</p> : null}
      {items !== null && shown.length === 0 ? <p className="mt-3 text-[14px] text-navy-900/70">{items.length ? "Nothing matches." : "No uploads yet."}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((m) => (
          <figure key={m.name} className="overflow-hidden rounded-2xl bg-mist">
            <div className="relative">
              <MediaThumb src={m.url} className="aspect-[4/3] w-full" />
              {mediaKind(m.url) !== "image" ? (
                <span className="absolute left-2 top-2 rounded-full bg-navy-900/85 px-2 py-0.5 text-[11px] font-semibold text-white">{kindLabel[mediaKind(m.url)]}</span>
              ) : null}
            </div>
            <figcaption className="space-y-2 p-3">
              <p className="truncate text-[12.5px] text-navy-900/70" title={m.name}>{m.name} · {kb(m.size)}</p>
              <div className="flex flex-wrap gap-1.5">
                {onPick ? (
                  <button type="button" onClick={() => onPick(m.url)} className="cursor-pointer rounded-full bg-navy-800 px-3 py-1.5 text-[12.5px] font-semibold text-white">Use this</button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(m.url);
                      setCopied(m.name);
                      setTimeout(() => setCopied(null), 1500);
                    }}
                    className="cursor-pointer rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-navy-900"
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
                      className="cursor-pointer rounded-full bg-[#b42318] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      Delete
                    </button>
                    <button type="button" onClick={() => setConfirm(null)} className="cursor-pointer rounded-full bg-white px-3 py-1.5 text-[12.5px]">Keep</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirm(m.name)} className="cursor-pointer rounded-full px-3 py-1.5 text-[12.5px] text-navy-900/70 hover:text-[#b42318]">Delete…</button>
                )}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
      {filter === "all" || filter === "image" ? (
        <>
          <h3 className="mt-8 text-[13px] font-semibold uppercase tracking-[0.12em] text-navy-900/65">Photos already on the website</h3>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {siteImages.filter(allowed).map((src) => (
              <figure key={src} className="overflow-hidden rounded-2xl bg-mist">
                <MediaThumb src={src} className="aspect-[4/3] w-full" />
                {onPick ? (
                  <button type="button" onClick={() => onPick(src)} className="w-full cursor-pointer py-2 text-[12.5px] font-semibold text-navy-900 hover:bg-lime-300">Use this</button>
                ) : (
                  <p className="truncate p-2 text-[11.5px] text-navy-900/70">{src}</p>
                )}
              </figure>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
