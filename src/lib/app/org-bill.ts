import "server-only";
import { billOf, periodsOf, type Bill, type Period } from "./org-report";
import { firstVisitDay, orgVisits, type OrgSource } from "./orgs";
import { dayKey } from "./time";

/** Every bill's days, and the one asked for (the newest that has begun, if none was). */
export async function billData(view: OrgSource, from: string): Promise<{ periods: Period[]; bill: Bill | null }> {
  const first = await firstVisitDay(view);
  if (first > dayKey()) return { periods: [], bill: null };
  const periods = periodsOf(view.org, first);
  const period = periods.find((p) => p.from === from) ?? periods[0];
  return { periods, bill: period ? billOf(await orgVisits(view, period), period, view.org) : null };
}
