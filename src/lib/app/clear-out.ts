import "server-only";
import { visitsBetween } from "./orgs";
import { deletePhotos, followUps, messages, people, visitNotes, visits, type Person, type Visit } from "./store";
import { addMonths, dayKey, ukTime } from "./time";

/**
 * Deletes the words and photos of old visits, and old messages, once the owner has chosen how long to keep them in
 * Admin > Automations. It can't be undone.
 *
 * The visit itself stays (its day, length, visitor and rating), because bills, reports and hours need it. So does
 * everything about a visit where a worry was raised or nobody answered, and every message about that person.
 */

/** As many as one night has time for. The rest go the next night. */
const VISITS = 300;
const MESSAGES = 5000;
const PART = 50;

const parts = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / PART) }, (_, i) => list.slice(i * PART, i * PART + PART));
const over = ["finished", "no_answer", "cancelled"];
const hasWords = (v: Visit) => !!(v.update || v.ask || v.rating_note || v.delay);
/** Someone still has to read it, or it is part of a worry. */
const mustStay = (v: Visit) => v.status === "no_answer" || !!v.update?.concern || (!!v.update && !v.update.closed && !v.update_ok_at);

/** Which of these a worry is on record for. Any problem reading them stops the clear-out: nothing is deleted on a guess. */
async function worried(by: "visit_id" | "person_id", ids: string[]): Promise<Set<string>> {
  const found = await Promise.all(parts(ids).map((part) => followUps.list({ in: { [by]: part, kind: ["concern", "no_answer", "help"] } })));
  if (found.some((rows) => rows.length === 1000)) throw new Error("Too many worries to check at once, so nothing was cleared out.");
  return new Set(found.flat().map((f) => f[by]!));
}

async function everyone(): Promise<Person[]> {
  const all: Person[] = [];
  for (;;) {
    const last = all.at(-1)?.id;
    const next = await people.list({ ...(last ? { gte: { id: last } } : {}), order: ["id", "asc"], limit: 1000 });
    all.push(...next.filter((p) => p.id !== last));
    if (next.length < 1000) return all;
  }
}

/** `look` only counts. `more` means there was too much for one go. */
export async function clearOut(months: number, look = false): Promise<{ visits: number; messages: number; more: boolean }> {
  const done = { visits: 0, messages: 0, more: false };
  if (!Number.isInteger(months) || months < 6) return done;
  const before = ukTime(addMonths(dayKey(), -months), "00:00");

  const old = (await visitsBetween(null, Date.UTC(2026, 0, 1), before.getTime())).filter((v) => over.includes(v.status) && !mustStay(v));
  const keep = await worried("visit_id", old.map((v) => v.id));
  for (const part of parts(old.filter((v) => !keep.has(v.id)))) {
    if (done.visits >= VISITS && !look) {
      done.more = true;
      break;
    }
    const notes = await visitNotes.list({ in: { visit_id: part.map((v) => v.id) } });
    for (const v of part) {
      const its = notes.filter((n) => n.visit_id === v.id);
      if ((!hasWords(v) && !its.length) || its.some((n) => n.concern || (!n.private && !n.ok_at))) continue;
      done.visits++;
      if (look) continue;
      // Photos first: once the visit forgets their names, nothing could find them again.
      if (!(await deletePhotos(v.update?.photos ?? []))) throw new Error("A photo could not be deleted, so the clear-out stopped.");
      if (its.length) await visitNotes.remove({ eq: { visit_id: v.id } });
      await visits.update(v.id, { update: null, ask: "", rating_note: null, ...(v.delay ? { delay: null } : {}) });
    }
  }

  const all = await everyone();
  const safe = await worried("person_id", all.map((p) => p.id));
  for (const part of parts(all.filter((p) => !safe.has(p.id)).map((p) => p.id))) {
    for (;;) {
      const rows = await messages.list({ in: { person_id: part }, lt: { created_at: before.toISOString() }, order: ["created_at", "asc"], limit: 1000 });
      done.messages += rows.length;
      if (!look) for (const some of parts(rows)) await messages.remove({ eq: {}, in: { id: some.map((m) => m.id) } });
      if (rows.length < 1000) break;
      if (look || done.messages >= MESSAGES) {
        done.more = true;
        break;
      }
    }
    if (done.messages >= MESSAGES) break;
  }
  return done;
}
