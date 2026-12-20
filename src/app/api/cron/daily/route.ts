import { getContent } from "@/lib/cms";
import { logActivity, purgeOldEnquiries } from "@/lib/db";

// Runs every night on Vercel (see vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
// Deletes closed and declined requests older than the retention period set in the CMS.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  const months = Number((await getContent()).settings.privacy.retentionMonths) || 0;
  const deleted = await purgeOldEnquiries(months);
  if (deleted) await logActivity("Nightly clean-up", `${deleted} old requests deleted`, "privacy");
  return Response.json({ ok: true, months, deleted });
}
