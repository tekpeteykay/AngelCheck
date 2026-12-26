"use client";

import { offerVisit, takeBackOffer } from "@/app/connect/actions";
import type { OpenVisit } from "@/lib/app/offers";
import { minutesLabel } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { Btn, useAct } from "./client";
import { useT } from "../Language";

/** A visit nobody has yet. It leaves out who it is and where they live. */
export function AvailableVisit({ v, day, time }: { v: OpenVisit; day: string; time: string }) {
  const t = useT();
  const { busy, act } = useAct();
  return (
    <article className="glass rounded-[2rem] p-5">
      {v.wanted ? <p className="mb-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-ok px-3 text-[13.5px] font-semibold text-ok-fg"><AppIcon name="heartCheck" size={16} /> {t("The family asked for you")}</p> : null}
      <h3 className="text-[21px] font-semibold leading-tight text-fg">{t("{day}, {time}", { day, time })}</h3>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15.5px] text-fg/75">
        <span className="inline-flex items-center gap-1.5"><AppIcon name="clock" size={17} /> {minutesLabel(v.minutes, t)}</span>
        {v.town ? <span className="inline-flex items-center gap-1.5"><AppIcon name="pin" size={17} /> {v.town}</span> : null}
      </p>
      {v.tasks.length ? <ul className="mt-4 flex flex-wrap gap-1.5">{v.tasks.map((task) => <li key={task} className="rounded-full bg-card px-3.5 py-1.5 text-[14.5px] text-fg">{t(task)}</li>)}</ul> : null}
      {v.hasNote ? <p className="mt-3 text-[14.5px] leading-snug text-fg/65">{t("There’s a note from the family too. You’ll see it once the visit is yours.")}</p> : null}
      {v.camera ? <p className="mt-3 flex items-center gap-2 text-[14.5px] font-medium text-fg"><AppIcon name="camera" size={18} className="shrink-0" /> {t("They’d like you to wear a body camera.")}</p> : null}
      <div className="mt-5">
        {v.offered ? (
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-fg"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-500"><AppIcon name="tick" size={17} /></span> {t("You offered")}</p>
            <Btn tone="line" sm busy={busy} onClick={() => act(() => takeBackOffer(v.id))}>{t("I can’t now")}</Btn>
          </div>
        ) : v.clash ? (
          <p className="flex items-center gap-2 rounded-2xl bg-warn px-4 py-3 text-[14.5px] font-medium text-warn-fg"><AppIcon name="clock" size={18} className="shrink-0" /> {v.clash}</p>
        ) : (
          <Btn data-guide="offer" tone="navy" className="w-full" icon="tick" busy={busy} onClick={() => act(() => offerVisit(v.id))}>{t("I can do this")}</Btn>
        )}
      </div>
    </article>
  );
}
