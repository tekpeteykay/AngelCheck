import type { Metadata } from "next";
import { nowMs } from "@/lib/app/time";
import { Empty, Heading, Top, VisitRow } from "@/components/app/kit";
import { WeekStrip } from "@/components/app/WeekStrip";
import { LiquidButton } from "@/components/LiquidButton";
import { requireUser } from "@/lib/app/auth";
import { fillFor, viewVisits, visitsFor } from "@/lib/app/visits";

export const metadata: Metadata = { title: "Visits" };

export default async function Visits() {
  const me = await requireUser();
  if (me.role === "client") await fillFor(me);
  const day = 86400_000;
  const all = await viewVisits(await visitsFor(me, { from: nowMs() - 90 * day, to: nowMs() + 190 * day }), me);
  const show = me.role === "client" ? "person" : "both";
  const today = nowMs() - 3 * 3600_000;
  const ahead = all.filter((v) => Date.parse(v.starts_at) >= today && !["cancelled", "finished", "no_answer"].includes(v.status));
  const past = all.filter((v) => !ahead.includes(v)).reverse();
  const inWeek = all.filter((v) => v.status !== "cancelled");
  return (
    <main className="cx-page">
      <Top title={me.role === "staff" ? "Your diary" : "Visits"} right={me.role === "client" || me.role === "office" ? <LiquidButton href="/connect/book" size="sm" variant="navy" icon="plus">Book</LiquidButton> : null} />
      {all.length ? (
        <div className="cx-in space-y-7">
          <WeekStrip visits={inWeek.map((v) => ({ id: v.id, at: v.starts_at }))} empty="Nothing on this day." bookLink={me.role === "client"}>
            {inWeek.map((v) => <VisitRow key={v.id} v={v} show={show} />)}
          </WeekStrip>
          {ahead.length ? (
            <section>
              <Heading>Coming up</Heading>
              <div className="tray space-y-2">{ahead.slice(0, 30).map((v) => <VisitRow key={v.id} v={v} show={show} />)}</div>
            </section>
          ) : null}
          {past.length ? (
            <section>
              <Heading>Past visits</Heading>
              <div className="tray space-y-2">{past.slice(0, 30).map((v) => <VisitRow key={v.id} v={v} show={show} />)}</div>
            </section>
          ) : null}
        </div>
      ) : (
        <Empty icon="diary" title="No visits yet" text={me.role === "staff" ? "Visits that are yours will show here. You can also offer to take one." : "Book the first one. It takes about a minute."}>
          {me.role === "staff" ? <LiquidButton href="/connect/available">See available visits</LiquidButton> : <LiquidButton href="/connect/book">Book a visit</LiquidButton>}
        </Empty>
      )}
    </main>
  );
}
