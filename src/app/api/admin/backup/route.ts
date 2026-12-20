import { getAdminSession } from "@/lib/admin-auth";
import { exportAll, logActivity } from "@/lib/db";

// Owner-only download of everything the website stores (requests, payments, content, team logins
// without passwords). Keep the file somewhere safe: it contains personal data.
export async function GET() {
  const me = await getAdminSession();
  if (!me || me.role !== "owner") return new Response("Not allowed", { status: 403 });
  const data = await exportAll();
  await logActivity(me.name || me.email, "Downloaded a full backup");
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify({ exported_at: new Date().toISOString(), ...data }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="angelcheck-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
