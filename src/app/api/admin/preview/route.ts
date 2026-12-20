import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";

// Turns draft preview on (admins only) or off, then opens the page.
// /api/admin/preview?path=/about        → see /about with unpublished drafts
// /api/admin/preview?exit=1&path=/about → back to the live website
export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get("path") || "/";
  const path = raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\") ? raw : "/";
  const draft = await draftMode();
  if (url.searchParams.get("exit")) {
    draft.disable();
    redirect(path);
  }
  if (!(await getAdminSession())) redirect("/admin/login");
  draft.enable();
  redirect(path);
}
