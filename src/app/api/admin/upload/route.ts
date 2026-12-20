import { getAdminSession } from "@/lib/admin-auth";
import { liveWithoutDatabase, uploadMedia } from "@/lib/db";

// Local-only upload for films, GIFs and captions when Supabase Storage isn't set up.
// On the live site files go straight to Supabase Storage instead (see startFileUpload).
const TYPES: Record<string, { type: string; max: number }> = {
  mp4: { type: "video/mp4", max: 50 * 1024 * 1024 },
  webm: { type: "video/webm", max: 50 * 1024 * 1024 },
  vtt: { type: "text/vtt", max: 1024 * 1024 },
  gif: { type: "image/gif", max: 20 * 1024 * 1024 },
};

export async function POST(req: Request) {
  if (!(await getAdminSession())) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (liveWithoutDatabase()) return Response.json({ error: "Uploads need Supabase on the live site." }, { status: 400 });
  const name = new URL(req.url).searchParams.get("name") || "";
  const rule = TYPES[name.split(".").pop()?.toLowerCase() || ""];
  if (!rule || !/^[a-z0-9-]+\.[a-z0-9]+$/.test(name)) return Response.json({ error: "That file type isn’t allowed." }, { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length || bytes.length > rule.max) return Response.json({ error: "That file is too large." }, { status: 400 });
  try {
    const item = await uploadMedia(name, bytes, rule.type);
    return Response.json({ url: item.url });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload failed." }, { status: 500 });
  }
}
