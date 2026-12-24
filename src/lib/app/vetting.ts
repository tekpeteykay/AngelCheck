import "server-only";
import { ignoreMissingApp } from "../db";
import { now, users, vetting, type AppUser, type Vetting } from "./store";
import { addDays, dayKey } from "./time";
import { extraChecks, vetChecks } from "./words";

/**
 * Checks on visitors. Nobody can see or be given visits until the office has recorded every check and approved
 * them. Anyone without a record counts as not checked, so a missing row or table can never let someone through.
 */

export const blankVetting = (id: string): Vetting => ({ id, status: "collecting", details: {}, checks: {}, log: [], ask: "", work_until: null, warned: null, rev: 0, created_at: now() });

export async function vettingOf(id: string): Promise<Vetting> {
  return (await vetting.get(id).catch(ignoreMissingApp)) ?? blankVetting(id);
}
export async function vettingFor(ids: string[]): Promise<Map<string, Vetting>> {
  const rows = (await vetting.list({ in: { id: ids } }).catch(ignoreMissingApp)) ?? [];
  return new Map(ids.map((id) => [id, rows.find((r) => r.id === id) ?? blankVetting(id)]));
}

/** May this visitor go on a visit that day? A time-limited right to work counts up to and including its last day. */
export const clearedOn = (v: Vetting, day = dayKey()) => v.status === "approved" && (!v.work_until || day <= v.work_until);
export const isCleared = async (id: string, day?: string) => clearedOn(await vettingOf(id), day);

export type VetState = "collecting" | "sent" | "approved" | "lapsed" | "declined";
export const vetState = (v: Vetting): VetState => (v.status === "approved" && !clearedOn(v) ? "lapsed" : v.status);
export const vetLabel: Record<VetState, string> = { collecting: "Waiting for their details", sent: "Ready to check", approved: "Approved", lapsed: "Right to work ran out", declined: "Not going ahead" };

export const missingChecks = (v: Vetting) => vetChecks.filter((c) => !v.checks[c.key]);

/** Saves a change with a line in the history. False if someone else changed the record at the same moment. */
export async function changeVetting(old: Vetting, patch: Partial<Vetting>, by: Pick<AppUser, "name">, what: string): Promise<boolean> {
  const next = { ...patch, rev: old.rev + 1, log: [...old.log, { at: now(), by: by.name, what }] };
  if (old.rev > 0) return vetting.update(old.id, next, { eq: { rev: old.rev } });
  try {
    await vetting.insert({ ...old, ...next });
    return true;
  } catch (e) {
    if (await vetting.get(old.id)) return false;
    throw e;
  }
}

/** The ticks families see. They come from the recorded checks and can't be ticked by hand, apart from extra training. */
export async function showChecks(id: string, v: Vetting) {
  const u = await users.get(id);
  if (!u) return;
  const extra = (u.profile.checks ?? []).filter((c) => extraChecks.includes(c));
  await users.update(id, { profile: { ...u.profile, checks: [...vetChecks.filter((c) => c.badge && v.checks[c.key]).map((c) => c.badge), ...extra] } });
}

/** Once approved, the ID photo, share code and referees' contact details are no longer needed. */
export const tidyDetails = (d: Vetting["details"]): Vetting["details"] => ({ ...d, id_photo: undefined, share_code: undefined, referees: d.referees?.map((r) => ({ ...r, contact: "" })) });

const WARN = [56, 28, 7, -1];
/** Visitors whose right to work is running out and who are due a reminder today. Each reminder goes once. */
export async function dueWorkWarnings(): Promise<{ user: AppUser; until: string; ended: boolean }[]> {
  const today = dayKey();
  const rows = (await vetting.list({ eq: { status: "approved" }, lt: { work_until: addDays(today, WARN[0] + 1) } }).catch(ignoreMissingApp)) ?? [];
  const out = [];
  for (const v of rows) {
    if (!v.work_until) continue;
    const left = Math.round((Date.parse(v.work_until) - Date.parse(today)) / 86400_000);
    const step = WARN.findLast((d) => left <= d)!;
    if (v.warned !== null && v.warned <= step) continue;
    const user = await users.get(v.id);
    // Marked first, so running this twice never sends it twice.
    if (user?.active && (await vetting.update(v.id, { warned: step, rev: v.rev + 1 }, { eq: { rev: v.rev } }))) out.push({ user, until: v.work_until, ended: left < 0 });
  }
  return out;
}
