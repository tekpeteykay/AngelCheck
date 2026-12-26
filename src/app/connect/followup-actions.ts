"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/app/auth";
import { changeFollowUp } from "@/lib/app/followups";
import { outcomes } from "@/lib/app/followup-words";
import { now } from "@/lib/app/store";
import { clean, cleanMultiline } from "@/lib/validation";
import type { Result } from "./actions";

// What the office does about a follow-up. Office only, and always in English.

const answer = (error: string | null, message: string): Result => {
  revalidatePath("/connect", "layout");
  return error ? { ok: false, error } : { ok: true, message };
};

/** "I'm dealing with this", also used to take over from someone else. */
export async function takeFollowUp(id: string, over = false): Promise<Result> {
  const me = await requireUser("office");
  const error = await changeFollowUp(clean(id, 90), me.name, (f) => {
    if (f.status === "closed") return "This has already been dealt with.";
    if (f.owner_id === me.id) return "You’re already dealing with this.";
    if (f.owner_id && !over) return "Someone else has just taken this.";
    return { patch: { status: "handling", owner_id: me.id }, what: f.owner_id ? "Took this over" : "Said they’re dealing with it" };
  });
  return answer(error, "It’s with you now");
}

export async function noteFollowUp(id: string, raw: string): Promise<Result> {
  const me = await requireUser("office");
  const text = cleanMultiline(raw, 1000);
  if (text.length < 3) return { ok: false, error: "Please write a few words." };
  return answer(await changeFollowUp(clean(id, 90), me.name, () => ({ patch: {}, what: `Note: ${text}` })), "Note added");
}

export async function closeFollowUp(id: string, did: string[], raw: string): Promise<Result> {
  const me = await requireUser("office");
  const outcome = outcomes.filter((o) => Array.isArray(did) && did.includes(o));
  const text = cleanMultiline(raw, 1000);
  if (text.length < 5) return { ok: false, error: "Please say what happened, so there’s a record." };
  const error = await changeFollowUp(clean(id, 90), me.name, (f) =>
    f.status === "closed" ? "This has already been dealt with." : { patch: { status: "closed", outcome, closed_at: now(), owner_id: f.owner_id ?? me.id }, what: `Dealt with${outcome.length ? ` (${outcome.join(", ")})` : ""}: ${text}` },
  );
  return answer(error, "Marked as dealt with");
}

export async function reopenFollowUp(id: string): Promise<Result> {
  const me = await requireUser("office");
  const error = await changeFollowUp(clean(id, 90), me.name, (f) => (f.status === "closed" ? { patch: { status: "handling", owner_id: me.id, closed_at: null }, what: "Opened this again" } : "This is already open."));
  return answer(error, "Opened again. It’s with you now");
}
