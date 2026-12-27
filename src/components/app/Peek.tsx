"use client";

import Link from "next/link";
import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useT } from "../Language";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { buzz } from "./buzz";

const HOLD = 450;

/**
 * Pressing and holding something calls `held` with its place on the screen. Spread the answer on the element.
 * A quick tap, a scroll or a swipe all carry on as usual, and a right click counts as holding.
 */
export function useHold(held?: (from: DOMRect) => void) {
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const skip = useRef(false); // lifting the finger after a hold isn't a tap
  const drop = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => drop, []);
  if (!held) return {};
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      drop();
      skip.current = false;
      if (e.button !== 0 || !e.isPrimary) return;
      const el = e.currentTarget;
      press.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { press.current = null; skip.current = true; buzz(12); held(el.getBoundingClientRect()); }, HOLD) };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 9) drop(); },
    onPointerUp: drop,
    onPointerCancel: drop,
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
      drop();
      skip.current = true;
      held(e.currentTarget.getBoundingClientRect());
    },
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (!skip.current || e.detail === 0) return;
      skip.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onDragStart: (e: MouseEvent<HTMLElement>) => e.preventDefault(),
  };
}

export type PeekAction = { label: string; icon: AppIconName; red?: boolean } & ({ href: string } | { run: () => void });

/** What was held, lifted up with everything behind it out of focus, and shortcuts under it. */
export function Peek({ from, label, actions, close, children }: { from: DOMRect; label: string; actions: PeekAction[]; close: () => void; children: ReactNode }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  /** The finger that opened this is still down. Until it touches again, lifting it must not press a shortcut. */
  const fresh = useRef(true);
  const leaving = useRef(false);

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    d.focus({ preventScroll: true });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const to = card.current!.getBoundingClientRect();
      const x = from.left + from.width / 2 - (to.left + to.width / 2);
      const y = from.top + from.height / 2 - (to.top + to.height / 2);
      card.current!.animate([{ transform: `translate(${x}px, ${y}px) scale(${Math.min(1, from.width / to.width)})` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(0.3, 1.3, 0.5, 1)" });
    }
    return () => d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- where it starts from matters only once
  }, []);

  const leave = (then?: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    dialog.current?.setAttribute("data-leaving", "");
    setTimeout(() => { close(); then?.(); }, 170);
  };
  const row = "flex min-h-[3.4rem] w-full items-center justify-between gap-4 px-5 text-start text-[16.5px] font-medium active:bg-fg/[0.07]";
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={label}
      className="cx-focus cx-peek"
      onCancel={(e) => { e.preventDefault(); leave(); }}
      onPointerDownCapture={() => { fresh.current = false; }}
      onContextMenu={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (fresh.current && e.detail) { e.preventDefault(); e.stopPropagation(); } }}
      onClick={(e) => { if (!(e.target as Element).closest("[data-inside]")) leave(); }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-[420px] flex-col justify-center gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
        <div ref={card} data-inside className="cx-peek-card overflow-hidden rounded-[2rem] bg-sheet p-5 text-fg">{children}</div>
        <ul data-inside className="cx-peek-menu w-[78%] divide-y divide-fg/10 self-end overflow-hidden rounded-[1.6rem] bg-sheet text-fg">
          {actions.map((a) => {
            const inside = <>{a.label}<AppIcon name={a.icon} size={21} className="shrink-0" /></>;
            const look = cx(row, a.red && "text-danger");
            return <li key={a.label}>{"href" in a ? <Link href={a.href} onClick={() => leave()} className={look}>{inside}</Link> : <button type="button" onClick={() => leave(a.run)} className={look}>{inside}</button>}</li>;
          })}
          <li><button type="button" onClick={() => leave()} className={row}>{t("Close")}<AppIcon name="close" size={19} className="shrink-0" /></button></li>
        </ul>
      </div>
    </dialog>
  );
}
