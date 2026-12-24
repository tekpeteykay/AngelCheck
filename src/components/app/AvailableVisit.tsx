"use client";

import { offerVisit, takeBackOffer } from "@/app/connect/actions";
import type { OpenVisit } from "@/lib/app/offers";
import { minutesLabel } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { Btn, useAct } from "./client";

/** A visit nobody has yet. It leaves out who it is and where they live. */
export function AvailableVisit({ v, day, time }: { v: OpenVisit; day: string; time: string }) {
  const { busy, act } = useAct();
  return (
    <article className="glass rounded-[2rem] p-5">
      {v.wanted ? <p className="mb-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-lime-300 px-3 text-[13.5px] font-semibold text-navy-900"><AppIcon name="heartCheck" size={16} /> The family asked for you</p> : null}
      <h3 className="text-[21px] font-semibold leading-tight text-navy-900">{day}, {time}</h3>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15.5px] text-navy-900/75">
        <span className="inline-flex items-center gap-1.5"><AppIcon name="clock" size={17} /> {minutesLabel(v.minutes)}</span>
        {v.town ? <span className="inline-flex items-center gap-1.5"><AppIcon name="pin" size={17} /> {v.town}</span> : null}
      </p>
      {v.tasks.length ? <ul className="mt-4 flex flex-wrap gap-1.5">{v.tasks.map((t) => <li key={t} className="rounded-full bg-white px-3.5 py-1.5 text-[14.5px] text-navy-900">{t}</li>)}</ul> : null}
      {v.hasNote ? <p className="mt-3 text-[14.5px] leading-snug text-navy-900/65">There’s a note from the family too. You’ll see it once the visit is yours.</p> : null}
      {v.camera ? <p className="mt-3 flex items-center gap-2 text-[14.5px] font-medium text-navy-900"><AppIcon name="camera" size={18} className="shrink-0" /> They’d like you to wear a body camera.</p> : null}
      <div className="mt-5">
        {v.offered ? (
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-navy-900"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-500"><AppIcon name="tick" size={17} /></span> You offered</p>
            <Btn tone="line" sm busy={busy} onClick={() => act(() => takeBackOffer(v.id))}>I can’t now</Btn>
          </div>
        ) : v.clash ? (
          <p className="flex items-center gap-2 rounded-2xl bg-[#fff1cf] px-4 py-3 text-[14.5px] font-medium text-[#5a3e00]"><AppIcon name="clock" size={18} className="shrink-0" /> {v.clash}.</p>
        ) : (
          <Btn tone="navy" className="w-full" icon="tick" busy={busy} onClick={() => act(() => offerVisit(v.id))}>I can do this</Btn>
        )}
      </div>
    </article>
  );
}
