// Tells a picture slot what kind of file it holds. Pure: safe on server and client.
export type MediaKind = "image" | "gif" | "video";

export function mediaKind(src: string | null | undefined): MediaKind {
  const s = (src || "").split(/[?#]/)[0].toLowerCase();
  if (/\.(mp4|webm|mov|m4v)$/.test(s)) return "video";
  if (s.endsWith(".gif")) return "gif";
  return "image";
}
