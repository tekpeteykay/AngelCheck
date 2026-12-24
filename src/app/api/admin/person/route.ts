import { getAdminSession } from "@/lib/admin-auth";
import { appDataFor } from "@/lib/app/store";
import { findPersonData, ignoreMissingApp, logActivity } from "@/lib/db";

// Owner-only: everything held about one email address, for a subject access request (GDPR).
export async function GET(req: Request) {
  const me = await getAdminSession();
  if (!me || me.role !== "owner") return new Response("Not allowed", { status: 403 });
  const email = (new URL(req.url).searchParams.get("email") || "").trim().toLowerCase();
  if (!/@/.test(email)) return new Response("Email needed", { status: 400 });
  const data = await findPersonData(email);
  const app = await appDataFor(email).catch(ignoreMissingApp);
  await logActivity(me.name || me.email, "Exported a person’s data", email);
  return new Response(JSON.stringify({ email, exported_at: new Date().toISOString(), requests: data.enquiries, payments: data.payments.map((p) => ({ ...p, token: undefined })), app }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="angelcheck-data-${email.replace(/[^a-z0-9]+/g, "-")}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
