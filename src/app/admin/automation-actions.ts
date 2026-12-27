"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { reportFor } from "@/lib/app/office-report";
import { automationSettings, saveAutomationSettings, type AutomationSettings } from "@/lib/app/store";
import { emailReport } from "@/lib/automations";
import { logActivity } from "@/lib/db";
import { rateLimited } from "@/lib/spam";

const names: Record<keyof AutomationSettings, string> = { autoReply: "automatic replies", weekly: "the weekly report", monthly: "the monthly report", chase: "the reminder about website requests" };

export async function switchAutomation(formData: FormData) {
  const me = await requireAdmin("owner");
  const key = String(formData.get("key")) as keyof AutomationSettings;
  if (!Object.hasOwn(names, key)) return;
  const on = formData.get("on") === "yes";
  if ((await automationSettings())[key] !== on) {
    await saveAutomationSettings({ [key]: on });
    await logActivity(me.name || me.email, `Switched ${on ? "on" : "off"} ${names[key]}`);
  }
  revalidatePath("/admin/automations");
}

export async function emailReportNow(formData: FormData) {
  const me = await requireAdmin();
  const days = reportFor(formData.get("kind"), formData.get("from"));
  const go = (k: "saved" | "error", text: string) => redirect(`/admin/automations?${k}=${encodeURIComponent(text)}`);
  if (!days) return go("error", "That report couldn’t be found.");
  if (await rateLimited("everyone", 10, 60 * 60_000, "report-now")) return go("error", "That’s a lot of reports in an hour. Please try again later, or download it instead.");
  const sent = await emailReport(days).catch((e) => {
    console.error("[automation] report not sent", e);
    return false;
  });
  if (!sent) return go("error", "The report couldn’t be emailed. Check the addresses under Website content › Site settings › Emails, or download it instead.");
  await logActivity(me.name || me.email, `Emailed the ${days.kind} report`, days.from);
  go("saved", `The report for ${days.label} is on its way to the team.`);
}
