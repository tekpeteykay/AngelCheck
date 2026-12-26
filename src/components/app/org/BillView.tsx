import Link from "next/link";
import type { ReactNode } from "react";
import type { Bill, Period } from "@/lib/app/org-report";
import { outcomeLabel } from "@/lib/app/org-report";
import { billings, count, money } from "@/lib/app/org-words";
import type { Org } from "@/lib/app/store";
import { clock, shortDay } from "@/lib/app/time";
import { minutesLabel } from "@/lib/app/words";
import { AppIcon } from "../AppIcon";
import { Copies } from "./OrgParts";

/** One bill, with arrows to the ones before and after. Used by the organisation and by the office. */
export function BillView({ org, bill, periods, base, action, small }: { org: Org; bill: Bill; periods: Period[]; base: string; action?: ReactNode; /** On the office's page, which has its own title. */ small?: boolean }) {
  const i = periods.findIndex((p) => p.from === bill.period.from);
  const [newer, older] = [periods[i - 1], periods[i + 1]];
  const arrow = (p: Period | undefined, label: string, icon: "chevronLeft" | "chevronRight") => (p ? <Link href={`${base}?bill=${p.from}`} scroll={false} aria-label={label} className="glass tap inline-flex h-11 w-11 items-center justify-center rounded-full text-fg"><AppIcon name={icon} size={21} /></Link> : <span className="h-11 w-11" />);
  const price = (n: number | null) => (n === null ? "To be agreed" : money(n));
  const owed = bill.paid ? bill.paid.total : bill.total;
  const Title = small ? "h2" : "h1";
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><Title className={small ? "px-1 text-[20px] font-semibold text-fg" : "text-[30px] font-semibold leading-tight text-fg"}>Bills</Title><p className={small ? "px-1 text-[15px] text-fg/70" : "mt-1 text-[16px] text-fg/70"}>{org.name}, {billings.find((b) => b.value === org.settings.billing)?.each}</p></div>
        {!small ? <Copies kind="bill" query={`bill=${bill.period.from}`} /> : null}
      </header>
      <div className="no-print flex items-center justify-between gap-3">{arrow(older, "Earlier bill", "chevronLeft")}<p className="text-center text-[17px] font-semibold text-fg">{bill.period.label}</p>{arrow(newer, "Later bill", "chevronRight")}</div>
      <section data-guide="bill" className="mist-navy rounded-[2rem] p-6">
        <p className="only-print text-[15px]">{bill.period.label}</p>
        <p className="text-[15px] opacity-85">{bill.paid ? "Paid" : bill.open ? "So far" : "To pay"}</p>
        <p className="mt-1 font-display text-[40px] font-semibold leading-none">{money(owed)}</p>
        <p className="mt-3 text-[15px] leading-snug opacity-85">{count(bill.visits, "visit")}{org.settings.po ? `. Order number ${org.settings.po}` : ""}. {bill.paid ? "Thank you." : bill.open ? "This bill is still open, so it may change." : ""}</p>
        {bill.unpriced ? <p className="mt-2 text-[15px] leading-snug">{count(bill.unpriced, "visit has", "visits have")} no price yet and {bill.unpriced === 1 ? "isn’t" : "aren’t"} in this total.</p> : null}
        {action ? <div className="mt-4">{action}</div> : null}
      </section>
      {bill.visits ? (
        <section className="glass rounded-[1.9rem] p-5">
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full text-[15px] text-fg">
              <thead><tr className="text-[14px] text-fg/70">{["Date", "Person", "Length", "", "Price"].map((h, n) => <th key={n} scope="col" className={`whitespace-nowrap px-2 py-2 font-semibold ${n === 4 ? "text-end" : "text-start"} ${n === 2 || n === 3 ? "max-sm:hidden" : ""}`}>{h || <span className="sr-only">What happened</span>}</th>)}</tr></thead>
              <tbody>
                {bill.lines.map((l) => <tr key={l.id} className="border-t border-fg/10"><td className="whitespace-nowrap px-2 py-2.5">{shortDay(l.at)}<span className="max-sm:hidden">, </span><span className="max-sm:block">{clock(l.at)}</span></td><td className="px-2 max-sm:py-2">{l.name}{l.ownRef ? <span className="block text-[13.5px] text-fg/65">{l.ownRef}</span> : null}<span className="block text-[13.5px] text-fg/65 sm:hidden">{minutesLabel(l.minutes)}, {outcomeLabel[l.outcome].toLowerCase()}</span></td><td className="whitespace-nowrap px-2 max-sm:hidden">{minutesLabel(l.minutes)}</td><td className="whitespace-nowrap px-2 max-sm:hidden">{outcomeLabel[l.outcome]}</td><td className="whitespace-nowrap px-2 text-end tabular-nums">{price(l.price)}</td></tr>)}
                {bill.quiet.map((l, n) => <tr key={`q${n}`} className="border-t border-fg/10"><td className="px-2 py-2.5" colSpan={2}>{count(l.n, "visit")} to people who keep theirs private<span className="block text-[13.5px] text-fg/65 sm:hidden">{minutesLabel(l.minutes)}, {outcomeLabel[l.outcome].toLowerCase()}</span></td><td className="whitespace-nowrap px-2 max-sm:hidden">{minutesLabel(l.minutes)}</td><td className="whitespace-nowrap px-2 max-sm:hidden">{outcomeLabel[l.outcome]}</td><td className="whitespace-nowrap px-2 text-end tabular-nums">{l.price === null ? price(null) : money(l.price * l.n)}</td></tr>)}
              </tbody>
              <tfoot><tr className="border-t-2 border-fg/25 text-[16px] font-semibold"><td className="px-2 py-3" colSpan={2}>Total</td><td className="max-sm:hidden" /><td className="max-sm:hidden" /><td className="px-2 text-end tabular-nums">{money(bill.total)}</td></tr></tfoot>
            </table>
          </div>
        </section>
      ) : <p className="glass rounded-[1.9rem] p-5 text-[16px] text-fg">No visits to pay for in these dates.</p>}
      <p className="px-2 text-[14px] leading-relaxed text-fg/70">Completed visits{org.settings.charge_no_answer ? ", and visits where nobody answered the door," : ""} are charged. Cancelled ones aren’t. This is a summary of visits, not a VAT invoice.</p>
    </>
  );
}
