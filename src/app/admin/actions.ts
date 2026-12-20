"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE, isAdmin, passwordMatches, sessionValue } from "@/lib/admin-auth";
import { createPaymentLink, getEnquiry, getPlan, savePlan, updateEnquiryStatus, type EnquiryStatus } from "@/lib/db";

export async function login(formData: FormData) {
  const pw = String(formData.get("password") || "");
  if (!passwordMatches(pw)) redirect("/admin?error=1");
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, sessionValue(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  redirect("/admin");
}

export async function logout() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  redirect("/admin");
}

async function guard() {
  if (!(await isAdmin())) redirect("/admin");
}

export async function setStatus(formData: FormData) {
  await guard();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as EnquiryStatus;
  if (!["new", "screening", "accepted", "declined", "closed"].includes(status)) return;
  await updateEnquiryStatus(id, status);
  revalidatePath("/admin");
}

export async function makePaymentLink(formData: FormData) {
  await guard();
  const id = String(formData.get("id"));
  const planId = String(formData.get("plan_id"));
  const founding = formData.get("founding") === "on";
  const enquiry = await getEnquiry(id);
  const plan = await getPlan(planId);
  if (!enquiry || !plan) redirect("/admin?tab=enquiries&error=link");
  // Payment links only after the request has been screened and accepted.
  if (enquiry.status !== "accepted") await updateEnquiryStatus(id, "accepted");
  const link = await createPaymentLink({
    enquiry_id: enquiry.id,
    plan_id: plan.id,
    customer_email: enquiry.email,
    customer_name: enquiry.full_name,
    founding_offer: founding,
  });
  redirect(`/admin?tab=payments&created=${link.token}`);
}

export async function updatePlan(formData: FormData) {
  await guard();
  const id = String(formData.get("id"));
  const plan = await getPlan(id);
  if (!plan) return;
  const pounds = (v: FormDataEntryValue | null) => {
    const n = Math.round(parseFloat(String(v ?? "")) * 100);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const standard = pounds(formData.get("standard"));
  const intro = pounds(formData.get("intro"));
  await savePlan({
    ...plan,
    name: String(formData.get("name") || plan.name).slice(0, 80),
    allowance: String(formData.get("allowance") || plan.allowance).slice(0, 120),
    summary: String(formData.get("summary") || plan.summary).slice(0, 240),
    standardPence: standard ?? plan.standardPence,
    introPence: intro && standard && intro < standard ? intro : intro && intro < plan.standardPence ? intro : null,
    active: formData.get("active") === "on",
    highlight: formData.get("highlight") === "on",
  });
  revalidatePath("/", "layout");
  redirect("/admin?tab=pricing&saved=" + id);
}
