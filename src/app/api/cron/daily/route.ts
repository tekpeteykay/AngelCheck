import { fillAll } from "@/lib/app/visits";
import { getContent } from "@/lib/cms";
import { ignoreMissingApp, logActivity, purgeOldEnquiries } from "@/lib/db";

// Runs every night on Vercel (see vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
// Deletes closed and declined requests older than the retention period set in the CMS,
// and keeps repeating visits booked in the app in the diary four weeks ahead.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  const months = Number((await getContent()).settings.privacy.retentionMonths) || 0;
  const deleted = await purgeOldEnquiries(months);
  if (deleted) await logActivity("Nightly clean-up", `${deleted} old requests deleted`, "privacy");
  const visits = await fillAll().catch(ignoreMissingApp);
  return Response.json({ ok: true, months, deleted, visits });
}
