import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AvailableVisit } from "@/components/app/AvailableVisit";
import { Live } from "@/components/app/client";
import { Empty, Heading, Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { openVisitsFor } from "@/lib/app/offers";
import { isCleared } from "@/lib/app/vetting";
import { clock, longDay } from "@/lib/app/time";

export const metadata: Metadata = { title: "Available visits" };

export default async function Available() {
  const me = await requireUser("staff");
  if (!(await isCleared(me.id))) redirect("/connect");
  const list = await openVisitsFor(me);
  const show = (part: NonNullable<typeof list>) => <div className="space-y-3">{part.map((v) => <AvailableVisit key={v.id} v={v} day={longDay(v.starts_at)} time={clock(v.starts_at)} />)}</div>;
  const waiting = list?.filter((v) => v.offered) ?? [];
  const free = list?.filter((v) => !v.offered).sort((a, b) => Number(b.wanted) - Number(a.wanted)) ?? [];
  return (
    <main className="cx-page">
      <Live every={60} />
      <Top title="Available visits" />
      {list?.length ? (
        <div className="cx-in space-y-7">
          <p className="px-1 text-[16px] leading-relaxed text-navy-900/75">Tell us which ones you can do. The office will confirm, then you’ll see who you’re visiting and where.</p>
          {waiting.length ? <section><Heading>Waiting for the office</Heading>{show(waiting)}</section> : null}
          {free.length ? <section>{waiting.length ? <Heading>More visits</Heading> : null}{show(free)}</section> : null}
        </div>
      ) : list ? (
        <Empty icon="calendarHeart" title="Nothing free right now" text="Every visit has someone going. New ones will show here." />
      ) : (
        <Empty icon="calendarHeart" title="Nearly ready" text="Soon you’ll be able to pick the visits you can do from here." />
      )}
    </main>
  );
}
