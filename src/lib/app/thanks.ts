import "server-only";
import { ignoreMissingApp } from "../db";
import { now, thanks, users, type AppUser, type Thanks, type Visit } from "./store";
import { firstName } from "./words";

// The one-tap thank you: a family member taps a heart on a visit's update, and the visitor sees it.

/** Null until migration 0019 has added the table. Then the heart isn't shown. */
const quietly = (p: Promise<Thanks[]>) => p.catch(ignoreMissingApp);

/** Once the family can read the visitor's own words. A visit the office closed has none. */
export const canThank = (v: Pick<Visit, "status" | "staff_id" | "update" | "update_ok_at">) => v.status === "finished" && !!v.staff_id && !!v.update && !v.update.closed && !!v.update_ok_at;

/** Returns false if they had already said it. */
export async function addThanks(v: Visit, me: AppUser): Promise<boolean> {
  const id = `${v.id}:${me.id}`;
  if (await thanks.first({ eq: { id } })) return false;
  try {
    await thanks.insert({ id, visit_id: v.id, user_id: me.id, staff_id: v.staff_id!, created_at: now() });
    return true;
  } catch (e) {
    if (/duplicate|unique/i.test(e instanceof Error ? e.message : "")) return false; // two taps at the same moment
    throw e;
  }
}

/** For a family: whether to show the heart on this visit, and whether they have tapped it. */
export async function heartFor(v: Visit | undefined, me: AppUser): Promise<{ said: boolean } | null> {
  if (!v || me.role !== "client" || !canThank(v)) return null;
  const list = await quietly(thanks.list({ eq: { id: `${v.id}:${me.id}` } }));
  return list && { said: list.length > 0 };
}

/** First names of everyone who said thank you for a visit, for its visitor and the office. */
export async function thankedBy(v: Visit): Promise<string[]> {
  const list = (await quietly(thanks.list({ eq: { visit_id: v.id }, order: ["created_at", "asc"] }))) ?? [];
  // Someone else may have done the visit when it was said.
  const from = list.filter((x) => x.staff_id === v.staff_id).map((x) => x.user_id);
  const found = await users.list({ in: { id: from } });
  return from.flatMap((id) => found.find((u) => u.id === id)?.name || []).map(firstName);
}

/** How many times families have thanked a visitor. */
export const thanksCount = async (staffId: string) => (await quietly(thanks.list({ eq: { staff_id: staffId } })))?.length ?? 0;
