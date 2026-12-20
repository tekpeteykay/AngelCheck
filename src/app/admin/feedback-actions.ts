"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { createFeedbackLink, logActivity, setFeedbackLinkActive } from "@/lib/db";

export async function newFeedbackLink(formData: FormData) {
  const me = await requireAdmin();
  const label = String(formData.get("label") || "").trim().slice(0, 80) || "Client";
  await createFeedbackLink(label, me.name);
  await logActivity(me.name, "Created a feedback link", label);
  revalidatePath("/admin/feedback");
}

export async function toggleFeedbackLink(token: string, active: boolean) {
  const me = await requireAdmin();
  await setFeedbackLinkActive(token, active);
  await logActivity(me.name, active ? "Turned a feedback link back on" : "Switched off a feedback link");
  revalidatePath("/admin/feedback");
}
