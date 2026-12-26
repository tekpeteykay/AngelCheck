"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { archivePerson, beforeRemoving, type Leaving } from "@/app/connect/actions";
import { friendlyTime } from "@/lib/app/time";
import { say } from "@/lib/i18n/translate";
import { useT } from "../Language";
import { AppIcon } from "./AppIcon";
import { Btn, Sheet, Spinner, useAct } from "./client";

type Who = { id: string; first: string };
const SHOWN = 4;

/** "Remove Margaret?", after checking for visits and plans that would be left behind. */
export function RemoveSheet({ person, close, stay, onRemoved }: { person: Who; close: () => void; stay?: boolean; onRemoved?: () => void }) {
  const t = useT();
  const { busy, act } = useAct();
  const [found, setFound] = useState<Leaving | { error: string } | null>(null);
  const { id, first } = person;
  useEffect(() => {
    let gone = false;
    beforeRemoving(id)
      .then((r) => { if (!gone) setFound(r.ok ? r.leaving : { error: r.error }); })
      .catch(() => { if (!gone) setFound({ error: navigator.onLine ? say("Something went wrong. Please try again.") : say("You’re offline. Please try again when you have signal.") }); });
    return () => { gone = true; };
  }, [id]);
  const text = "text-[16px] leading-relaxed text-fg/75";

  if (found && "visits" in found && found.visits.length) {
    const more = found.visits.length - SHOWN;
    return (
      <Sheet open close={close} title={t("{name} still has visits booked", { name: first })}>
        <p className={text}>{t("Please cancel these first, so nobody turns up for a visit you can’t see. Then you can remove {name}.", { name: first })}</p>
        <div className="mt-5 space-y-2">
          {found.visits.slice(0, SHOWN).map((v) => (
            <Link key={v.id} href={`/connect/visits/${v.id}`} className="tap flex min-h-14 items-center gap-3 rounded-[1.4rem] bg-fg/[0.06] px-4 text-[16px] font-semibold text-fg">
              <AppIcon name="calendarHeart" size={20} className="shrink-0" />
              <span className="min-w-0 flex-1">{friendlyTime(v.at, t)}</span>
              <AppIcon name="chevronRight" size={19} className="icon-directional text-fg/50" />
            </Link>
          ))}
          {more > 0 ? <p className="px-1 pt-1 text-[14.5px] text-fg/65">{more === 1 ? t("And 1 more visit.") : t("And {n} more visits.", { n: more })}</p> : null}
        </div>
        {found.plan ? <p className="mt-4 text-[14.5px] leading-snug text-fg/70">{t("To stop regular visits all at once, pause them on {name}’s page.", { name: first })}</p> : null}
        <div className="mt-6 grid gap-2.5">
          {found.plan ? <Link href={`/connect/family/${id}`} onClick={close} className="btn btn-navy">{t("See {name}’s page", { name: first })}</Link> : null}
          <Btn tone="line" onClick={close}>{t("Go back")}</Btn>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open close={close} title={t("Remove {name}?", { name: first })}>
      {!found ? (
        <p className="flex min-h-24 items-center justify-center text-fg"><Spinner /><span className="sr-only">{t("One moment")}</span></p>
      ) : "error" in found ? (
        <p className={text}>{t(found.error)}</p>
      ) : (
        <div className="space-y-3">
          <p className={text}>{t("{name}, their past visits and their messages will no longer show in the app. You can add them again later, but the past visits won’t come back.", { name: first })}</p>
          {found.unpaid ? <p className={text}>{t("The regular visits waiting to be paid for will be cancelled too.")}</p> : null}
          {found.plan ? <p className="rounded-[1.4rem] bg-warn p-4 text-[15px] font-medium leading-snug text-warn-fg">{found.plan === "yours" ? t("This doesn’t stop your plan payments. You can use the plan for someone else, or change it under You.") : t("This doesn’t stop the plan payments. Whoever pays for the plan can change it under You.")}</p> : null}
        </div>
      )}
      <div className="mt-6 grid gap-2.5">
        {found && !("error" in found) ? <Btn tone="red" busy={busy} onClick={() => act(() => archivePerson(id, stay), () => { close(); onRemoved?.(); })}>{t("Remove {name}", { name: first })}</Btn> : null}
        <Btn tone="line" onClick={close}>{t("Go back")}</Btn>
      </div>
    </Sheet>
  );
}

export function RemoveButton({ person }: { person: Who }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn tone="line" className="w-full !text-danger" onClick={() => setOpen(true)}>{t("Remove {name}", { name: person.first })}</Btn>
      {open ? <RemoveSheet person={person} close={() => setOpen(false)} /> : null}
    </>
  );
}

const HOLD = 500;
/** Press and hold, on top of a normal tap. A right click or the keyboard's menu key does the same. Moving the finger, as when scrolling, calls it off. */
export function useHold(held: (id: string) => void) {
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const stop = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => stop, []);
  const fire = (id: string, finger: boolean) => {
    stop();
    if (finger) {
      // Lifting the finger also counts as a tap. That one tap must not choose the person, or press something in the panel.
      const swallow = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
      const lifted = () => {
        window.removeEventListener("pointerup", lifted, true);
        window.removeEventListener("pointercancel", lifted, true);
        setTimeout(() => window.removeEventListener("click", swallow, true), 80);
      };
      window.addEventListener("click", swallow, true);
      window.addEventListener("pointerup", lifted, true);
      window.addEventListener("pointercancel", lifted, true);
      navigator.vibrate?.(12);
    }
    held(id);
  };
  return (id: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      stop();
      if (e.button !== 0 || !e.isPrimary) return;
      press.current = { timer: setTimeout(() => fire(id, true), HOLD), x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: React.PointerEvent) => { if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) stop(); },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      // On Android a long press sends this too, sometimes before the timer.
      fire(id, !!press.current);
    },
  });
}
