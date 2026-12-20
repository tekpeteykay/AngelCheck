import { promises as fs } from "fs";
import path from "path";
import { localMediaPath } from "@/lib/db";

// Serves images, films and captions uploaded in the admin media library when Supabase Storage isn't set up (local use).
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".mp4": "video/mp4", ".webm": "video/webm", ".vtt": "text/vtt; charset=utf-8" };

export async function GET(_req: Request, ctx: RouteContext<"/api/media/[name]">) {
  const { name } = await ctx.params;
  const type = TYPES[path.extname(name).toLowerCase()];
  if (!type || !/^[a-z0-9._-]+$/i.test(name)) return new Response("Not found", { status: 404 });
  try {
    const bytes = await fs.readFile(localMediaPath(name));
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
