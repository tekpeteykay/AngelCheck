import { getAdminSession } from "@/lib/admin-auth";
import { hoursFile, hoursFor, hoursMonth } from "@/lib/app/hours";
import { logActivity } from "@/lib/db";

// Downloads a month of visitor hours and miles as a spreadsheet: one line for each visitor, or for each visit.
export async function GET(req: Request) {
  const me = await getAdminSession();
  if (!me) return new Response("Not allowed", { status: 403 });
  const q = new URL(req.url).searchParams;
  const month = hoursMonth(q.get("month"));
  const name = month.from.slice(0, 7);
  if (q.get("month") !== name) return new Response("Not found", { status: 404 });
  const each = q.get("each") === "visit" ? "visit" : "visitor";
  const file = hoursFile(await hoursFor(month), each);
  await logActivity(me.name || me.email, "Downloaded visitor hours", name);
  return new Response(file, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="AngelCheck-hours-by-${each}-${name}.csv"`, "Cache-Control": "private, no-store" } });
}
