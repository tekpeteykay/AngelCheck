import { getAdminSession } from "@/lib/admin-auth";
import { officeReportFile, reportFor } from "@/lib/app/office-report";
import { logActivity } from "@/lib/db";

// Downloads one of the office's weekly or monthly reports as a PDF. Totals only.
export async function GET(req: Request) {
  const me = await getAdminSession();
  if (!me) return new Response("Not allowed", { status: 403 });
  const q = new URL(req.url).searchParams;
  const days = reportFor(q.get("kind"), q.get("from"));
  if (!days) return new Response("Not found", { status: 404 });
  const { pdf, filename } = await officeReportFile(days);
  await logActivity(me.name || me.email, `Downloaded the ${days.kind} report`, days.from);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
}
