"use client";

/** Shrink big photos in the browser before upload: max 2400px wide, about 85% quality. */
export async function prepareImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const max = 2400;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.85));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.\w+$/, type === "image/png" ? ".png" : ".jpg"), { type });
}

/**
 * Upload a film or captions file. With Supabase the browser sends it straight to storage
 * (too big to pass through the site); otherwise it goes through the local admin upload route.
 */
export async function uploadLargeFile(
  kind: "video" | "captions" | "gif",
  file: File,
  start: (kind: "video" | "captions" | "gif", name: string, size: number) => Promise<{ ok: true; mode: "direct"; uploadUrl: string; url: string } | { ok: true; mode: "local"; name: string } | { ok: false; error: string }>,
): Promise<{ url: string; name: string }> {
  const t = await start(kind, file.name, file.size);
  if (!t.ok) throw new Error(t.error);
  if (t.mode === "direct") {
    const body = new FormData();
    body.append("cacheControl", "31536000");
    body.append("", file);
    const r = await fetch(t.uploadUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.message || "Upload failed. Please try again.");
    return { url: t.url, name: t.url.split("/").pop() || file.name };
  }
  const r = await fetch(`/api/admin/upload?name=${encodeURIComponent(t.name)}`, { method: "POST", body: file });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Upload failed.");
  return { url: j.url, name: t.name };
}
