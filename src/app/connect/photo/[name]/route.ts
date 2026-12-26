import { getUser } from "@/lib/app/auth";
import { PHOTO_NAME, readPhoto, visits } from "@/lib/app/store";
import { isCleared } from "@/lib/app/vetting";
import { personFor, visitFor } from "@/lib/app/visits";

// Private photos. Only shown to people who may see the person, visit or profile they belong to.
export async function GET(_req: Request, ctx: RouteContext<"/connect/photo/[name]">) {
  const { name } = await ctx.params;
  const [, kind, id] = name.match(PHOTO_NAME) ?? [];
  const user = await getUser();
  if (!user || !kind || user.role === "org") return new Response("Not found", { status: 404 });
  let ok = kind === "u"; // profile pictures: anyone signed in to the app
  if (kind === "p") {
    ok = !!(await personFor(user, id)) || (user.role === "staff" && (await isCleared(user.id)) && !!(await visits.first({ eq: { person_id: id, staff_id: user.id } })));
  }
  if (kind === "v") {
    const found = await visitFor(user, id);
    // A family sees visit photos once the update has been shared, and only ones still in it.
    ok = !!found && (user.role !== "client" || (!!found.visit.update_ok_at && !!found.visit.update?.photos.includes(name)));
  }
  // ID photos: the office, and the person who sent it.
  if (kind === "d") ok = user.role === "office" || user.id === id;
  const bytes = ok ? await readPhoto(name) : null;
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": kind === "d" ? "no-store" : "private, max-age=86400" } });
}
