import { clearOut } from "@/lib/app/clear-out";
import { note } from "@/lib/app/jobs";
import { count } from "@/lib/app/org-words";
import { automationSettings } from "@/lib/app/store";
import { fillAll } from "@/lib/app/visits";
import { getContent } from "@/lib/cms";
import { ignoreMissingApp, logActivity, purgeOldEnquiries } from "@/lib/db";

export const maxDuration = 300;

// Runs every night on Vercel (see vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
// Deletes closed and declined requests older than the retention period set in the CMS,
// keeps repeating visits booked in the app in the diary four weeks ahead,
// and clears out old visit notes, photos and messages if the owner has chosen how long to keep them.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  const months = Number((await getContent()).settings.privacy.retentionMonths) || 0;
  const deleted = await purgeOldEnquiries(months);
  if (deleted) await logActivity("Nightly clean-up", `${deleted} old requests deleted`, "privacy");
  const visits = await fillAll().catch(ignoreMissingApp);
  const cleared = await clearOld().catch((e) => {
    console.error("[automation] clear-out failed", e);
    return null;
  });
  return Response.json({ ok: true, months, deleted, visits, cleared });
}

async function clearOld() {
  const { keepMonths } = await automationSettings();
  if (!keepMonths) return null;
  const done = await clearOut(keepMonths);
  if (done.visits || done.messages) await note(`Cleared out the notes and photos of ${count(done.visits, "old visit")}, and ${count(done.messages, "old message")}`);
  return done;
}
