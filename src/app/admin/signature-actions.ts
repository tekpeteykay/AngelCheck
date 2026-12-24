"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { updateAdminUser } from "@/lib/db";
import type { Signature } from "@/lib/signature";
import { EMAIL_RE, clean, normalisePhone } from "@/lib/validation";

export type SignatureResult = { ok: true; signature: Signature } | { ok: false; error: string };

/** Saves the signed-in person's own signature. There is no id to pass, so nobody can edit someone else's. */
export async function saveMySignature(input: Signature): Promise<SignatureResult> {
  const me = await requireAdmin();
  if (me.master) return { ok: false, error: "The shared owner login can’t save a signature. Create a named login under Website logins." };
  const name = clean(input?.name, 80);
  const title = clean(input?.title, 80);
  const email = clean(input?.email, 120).toLowerCase();
  const typedPhone = clean(input?.phone, 30);
  if (!name || !title) return { ok: false, error: "Add your name and job title." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Choose an email address." };
  // A UK number typed as 07… is read as +44.
  const phone = typedPhone ? normalisePhone(typedPhone.replace(/^0(?!0)/, "+44")) : "";
  if (phone === null) return { ok: false, error: "That phone number doesn’t look right. Check it, or leave it empty." };
  const signature: Signature = { name, title, phone, email, emergency: input.emergency !== false };
  try {
    await updateAdminUser(me.id, { signature });
  } catch (e) {
    console.error("[signature] could not save:", e);
    return { ok: false, error: "Your signature couldn’t be saved. Please try again, or tell the site owner if it keeps happening." };
  }
  revalidatePath("/admin/signature");
  return { ok: true, signature };
}
