import "server-only";
import { ignoreMissingApp } from "../db";
import { visitNotes, type AppUser, type Visit, type VisitNote } from "./store";

// Notes a visitor adds after a visit has finished, for anything they forgot.

/** How many days after a visit its visitor can still add to it. */
export const NOTE_DAYS = 7;
export const canAddNote = (v: Pick<Visit, "status" | "times">, at = Date.now()) => v.status === "finished" && !!v.times.finished && at < Date.parse(v.times.finished) + NOTE_DAYS * 86400_000;

/** Empty while the table doesn't exist yet. */
const quietly = (p: Promise<VisitNote[]>) => p.catch((e) => ignoreMissingApp(e) as null).then((x) => x ?? []);

/** Written for the family, and still waiting for the office to read it. */
export const waitingNotes = () => quietly(visitNotes.list({ eq: { ok_at: null, private: false }, order: ["created_at", "asc"] }));

/** The notes this person may read. Families only get ones the office shared, and only once the update itself is shared. */
export async function notesOn(v: Visit, user: AppUser): Promise<VisitNote[]> {
  if (v.status !== "finished" || (user.role === "client" && !v.update_ok_at)) return [];
  const all = await quietly(visitNotes.list({ eq: { visit_id: v.id }, order: ["created_at", "asc"] }));
  if (user.role === "office") return all;
  return user.role === "staff" ? all.filter((n) => n.user_id === user.id) : user.role === "client" ? all.filter((n) => !n.private && n.ok_at) : [];
}
