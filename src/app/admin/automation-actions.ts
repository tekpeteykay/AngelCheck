"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { clearOut } from "@/lib/app/clear-out";
import { reportFor } from "@/lib/app/office-report";
import { automationSettings, saveAutomationSettings, type AutomationSwitch } from "@/lib/app/store";
import { count } from "@/lib/app/org-words";
import { emailReport } from "@/lib/automations";
import { logActivity } from "@/lib/db";
import { rateLimited } from "@/lib/spam";
import { keepChoices } from "./keep-choices";

const names: Record<AutomationSwitch, string> = { autoReply: "automatic replies", weekly: "the weekly report", monthly: "the monthly report", chase: "the reminders about website requests", suggest: "asking visitors about visits that need someone", renewals: "the DBS and training reminders", hours: "the message about visitor hours", followUp: "the follow-up messages" };

export async function switchAutomation(formData: FormData) {
  const me = await requireAdmin("owner");
  const key = String(formData.get("key")) as AutomationSwitch;
  if (!Object.hasOwn(names, key)) return;
  const on = formData.get("on") === "yes";
  if ((await automationSettings())[key] !== on) {
    await saveAutomationSettings({ [key]: on });
    await logActivity(me.name || me.email, `Switched ${on ? "on" : "off"} ${names[key]}`);
  }
  revalidatePath("/admin/automations");
}

const go = (k: "saved" | "error", text: string) => redirect(`/admin/automations?${k}=${encodeURIComponent(text)}`);

export async function saveRenewals(formData: FormData) {
  const me = await requireAdmin("owner");
  const [dbsYears, trainingYears] = ["dbsYears", "trainingYears"].map((k) => Number(formData.get(k)));
  if (![dbsYears, trainingYears].every((n) => Number.isInteger(n) && n >= 0 && n <= 5)) return go("error", "Please choose one of the options.");
  await saveAutomationSettings({ dbsYears, trainingYears });
  await logActivity(me.name || me.email, "Changed when DBS checks and training are due again");
  go("saved", "Saved.");
}

/** How long old visit notes, photos and messages are kept. Nothing is deleted here: the first clear-out is that night. */
export async function saveKeeping(formData: FormData) {
  const me = await requireAdmin("owner");
  const months = Number(formData.get("months"));
  if (!keepChoices.includes(months)) return go("error", "Please choose one of the options.");
  if (months && formData.get("sure") !== "on") return go("error", "Please tick the box to say you know deleted records can’t be brought back.");
  await saveAutomationSettings({ keepMonths: months });
  await logActivity(me.name || me.email, months ? `Set old visit notes, photos and messages to be deleted after ${months} months` : "Switched off clearing out old records");
  if (!months) return go("saved", "Switched off. Nothing will be deleted.");
  const now = await clearOut(months, true).catch(() => null);
  go("saved", now ? `Saved. The first clear-out is tonight, at about half past 3. It will clear ${now.more ? "more than " : ""}${count(now.visits, "visit")} and ${count(now.messages, "message")}. Choose “Never” before then to stop it.` : "Saved. The first clear-out is tonight, at about half past 3. Choose “Never” before then to stop it.");
}

export async function emailReportNow(formData: FormData) {
  const me = await requireAdmin();
  const days = reportFor(formData.get("kind"), formData.get("from"));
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
