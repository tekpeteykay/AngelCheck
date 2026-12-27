import { requireAdmin } from "@/lib/admin-auth";
import { hoursFor, hoursMonth, hoursMonths } from "@/lib/app/hours";
import { count } from "@/lib/app/org-words";
import { dayKey, dayMonth } from "@/lib/app/time";
import { PageTitle, btnGhost, btnNavy, card, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

const time = (m: number) => `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;

/** Hours and miles for payroll. Never any pay amounts. */
export default async function Hours({ searchParams }: PageProps<"/admin/hours">) {
  await requireAdmin();
  const month = hoursMonth(param((await searchParams).month));
  const key = month.from.slice(0, 7);
  const rows = await hoursFor(month);
  const file = (each: string) => `/api/admin/hours?month=${key}&each=${each}`;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageTitle title="Visitor hours" lead="Added up from the visits in the app, ready for payroll." />
      <section className={card}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <form action="/admin/hours" className="flex items-end gap-2">
            <label className="flex flex-col text-[13px] font-semibold text-navy-900">Month<select name="month" key={key} defaultValue={key} className="field mt-1.5 !w-auto !py-2.5">{hoursMonths().map((m) => <option key={m.from} value={m.from.slice(0, 7)}>{m.label}</option>)}</select></label>
            <button className={btnGhost}>Show</button>
          </form>
          {rows.length ? <div className="flex flex-wrap gap-2"><a href={file("visitor")} className={btnNavy}>Download totals</a><a href={file("visit")} className={btnGhost}>Download every visit</a></div> : null}
        </div>
        {month.to >= dayKey() ? <p className="mt-4 rounded-2xl bg-mist px-4 py-3 text-[14.5px] text-navy-900">This month isn’t over yet, so these totals will still change.</p> : null}
        {rows.length ? (
          <ul className="mt-5 divide-y divide-navy-900/8">
            {rows.map((r) => (
              <li key={r.id} className="py-4">
                <h2 className="text-[17px] font-semibold text-navy-900">{r.name}</h2>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
                  <Figure label="Visits finished">{r.visits}</Figure>
                  <Figure label="Booked time">{time(r.booked)}</Figure>
                  <Figure label="Time there">{time(r.there)}</Figure>
                  <Figure label="Miles, estimated">{r.miles.toFixed(1)}</Figure>
                  <Figure label="Nobody answered">{r.noAnswer}</Figure>
                </dl>
                {r.check ? (
                  <details className="mt-3 rounded-2xl bg-lime-300/40 px-4 py-3 text-[14px] text-navy-900">
                    <summary className="cursor-pointer font-semibold">{count(r.check, "visit")} to check</summary>
                    <ul className="mt-2 space-y-1">{r.list.filter((v) => v.check).map((v) => <li key={v.ref}>{dayMonth(`${v.day}T12:00:00Z`)}, {v.start} ({v.ref}): {v.check.toLowerCase()}. Booked for {time(v.booked)}.</li>)}</ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        ) : <p className="mt-5 text-[15px] text-navy-900/70">No visits were finished in {month.label}.</p>}
      </section>
      <section className={card}>
        <h2 className="text-[17px] font-semibold text-navy-900">How it’s worked out</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14.5px] text-navy-900/75">
          <li>Booked time is how long the finished visits were meant to be.</li>
          <li>Time there runs from “I’ve arrived” to “Finish visit”. Visits to check are left out of it, because their times may be wrong.</li>
          <li>Miles are between one visit and the next on the same day, not to or from home. They’re an estimate: the straight line between the two postcodes, plus 30% for roads. Check them before you pay by the mile.</li>
        </ul>
      </section>
    </div>
  );
}

const Figure = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt className="text-[13px] text-navy-900/65">{label}</dt><dd className="text-[17px] font-semibold tabular-nums text-navy-900">{children}</dd></div>;
