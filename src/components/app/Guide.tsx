"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { forgetGuide, guideSeen } from "@/app/connect/actions";
import { guideFor, guides, tipId, type Tip } from "@/lib/app/guide";
import type { Role } from "@/lib/app/store";
import { useT } from "../Language";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { isAsking, setGuiding } from "./popups";

// ---------- screens that change without a new address ----------
let part = "";
const listeners = new Set<() => void>();
const listen = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};
const setPart = (name: string) => {
  part = name;
  listeners.forEach((f) => f());
};
/** Names the part of a screen that is showing, for screens that change without a new address. */
export function GuidePart({ name }: { name: string }) {
  useEffect(() => {
    setPart(name);
    return () => setPart("");
  }, [name]);
  return null;
}

// ---------- what this person has already seen ----------
// With their account, so a new phone doesn't start again, and on the phone, so nothing repeats if a save doesn't arrive.
const AGAIN = "ac-guide-again";
const keyOf = (who: string) => `ac-guide:${who}`;
const onPhone = (who: string): string[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(keyOf(who)) ?? "[]");
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
};

const GAP = 16; // between the lit part and the words
const PAD = 7; // how much room the lit part gets around it
type Box = { x: number; y: number; w: number; h: number; r: number };

const target = (at: string) => {
  for (const el of document.querySelectorAll<HTMLElement>(`main [data-guide="${at}"], nav [data-guide="${at}"]`)) {
    const b = el.getBoundingClientRect();
    if (b.width && b.height) return el;
  }
  return null;
};
const isFixed = (el: HTMLElement | null): boolean => !!el && (getComputedStyle(el).position === "fixed" || isFixed(el.parentElement));
function scroller(el: HTMLElement): Element {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  return document.scrollingElement ?? document.documentElement;
}
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The first time someone opens a screen: one button or part of it stays clear, everything else is blurred, and a few
 * words say what it does. Each tip shows once. It waits for the opening logo and for the notifications pop-up.
 */
export function Guide({ role, who, seen }: { role: Role | null; who: string; seen: string[] }) {
  const t = useT();
  const path = usePathname();
  const screen = guideFor(role, path, useSyncExternalStore(listen, () => part, () => ""));
  const known = useRef<Set<string> | null>(null);
  const [round, setRound] = useState(0); // goes up when someone asks to see the guide again
  const [tour, setTour] = useState<{ screen: string; tips: Tip[]; at: number } | null>(null);

  const remember = useCallback((ids: string[], send: boolean) => {
    ids.forEach((id) => known.current?.add(id));
    try { localStorage.setItem(keyOf(who), JSON.stringify([...(known.current ?? [])])); } catch {}
    if (send && role) void guideSeen([...(known.current ?? [])]).catch(() => {});
  }, [role, who]);

  useEffect(() => {
    known.current ??= new Set([...seen, ...onPhone(who)]);
    const left = (guides[screen] ?? []).filter((x) => !known.current!.has(tipId(screen, x)));
    if (!left.length) return;
    let steady = 0;
    let empty = 0;
    const timer = setInterval(() => {
      const busy = document.visibilityState === "hidden" || document.documentElement.dataset.splash || isAsking() || document.querySelector("dialog[open]") || document.activeElement?.matches("input, textarea") || !document.querySelector("main");
      if (busy) return void (steady = 0);
      const tips = left.filter((x) => target(x.at));
      // Nothing to point at yet. Something that turns up much later waits for the next time the screen is opened.
      if (!tips.length) return void (++empty > 14 && clearInterval(timer));
      if (++steady < 4) return; // lets the screen finish arriving
      clearInterval(timer);
      setGuiding(true);
      setTour({ screen, tips, at: 0 });
    }, 300);
    return () => {
      clearInterval(timer);
      setGuiding(false);
      setTour(null); // they went to another screen, for example with the phone's back button
    };
    // `seen` is only the starting point: after that this phone knows best.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, path, round, who]);

  useEffect(() => {
    const again = () => {
      known.current = new Set();
      setRound((n) => n + 1);
    };
    window.addEventListener(AGAIN, again);
    return () => window.removeEventListener(AGAIN, again);
  }, []);

  if (!tour || tour.screen !== screen) return null;
  const tip = tour.tips[tour.at];
  const last = tour.at === tour.tips.length - 1;
  const end = () => {
    setGuiding(false);
    setTour(null);
  };
  const next = () => {
    remember([tipId(screen, tip)], last);
    if (last) end();
    else setTour({ ...tour, at: tour.at + 1 });
  };
  const skip = () => {
    remember(guides[screen].map((x) => tipId(screen, x)), true);
    end();
  };
  /** Tapping the lit part itself. Any tips left over show the next time this screen is opened. */
  const open = () => {
    if (!tip.go) return next();
    remember([tipId(screen, tip)], true);
    const el = target(tip.at);
    end();
    // The guide has to be off the screen first, or the panel this opens would come up behind it.
    requestAnimationFrame(() => (el?.matches("a, button") ? el : el?.querySelector<HTMLElement>("a, button"))?.click());
  };
  const words = tip.mouse && role === "office" && window.matchMedia("(min-width: 1024px) and (hover: hover)").matches ? tip.mouse : { title: t(tip.title), text: t(tip.text) };
  return <Spotlight tip={tip} n={tour.at} of={tour.tips.length} title={words.title} text={words.text} next={next} skip={skip} open={open} />;
}

function Spotlight({ tip, n, of, title, text, next, skip, open }: { tip: Tip; n: number; of: number; title: string; text: string; next: () => void; skip: () => void; open: () => void }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const now = useRef<Box | null>(null); // where the light is, while it travels from one part to the next
  const lost = useRef(next);
  useEffect(() => { lost.current = next; });

  useEffect(() => {
    const d = dialog.current!;
    // Where they were, to put the screen back afterwards.
    const from = document.scrollingElement?.scrollTop ?? 0;
    const at = window.location.pathname;
    d.showModal();
    d.focus({ preventScroll: true });
    return () => {
      d.close();
      if (window.location.pathname === at) window.scrollTo({ top: from, behavior: calm() ? "instant" : "smooth" });
    };
  }, []);

  useEffect(() => {
    let el = target(tip.at);
    let gone = 0;
    let frame = 0;
    let drawn = "";
    let before = performance.now();
    const still = calm();
    const room = () => {
      const style = getComputedStyle(dialog.current!);
      return { W: dialog.current!.clientWidth, H: dialog.current!.clientHeight, top: parseFloat(style.paddingTop) || 0, bottom: parseFloat(style.paddingBottom) || 0, need: card.current!.offsetHeight + GAP + PAD };
    };
    const place = () => {
      if (!el) return;
      const across = el.getBoundingClientRect();
      const { W, H, top, bottom, need } = room();
      if (across.left < 0 || across.right > W) el.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
      if (isFixed(el)) return;
      const b = el.getBoundingClientRect();
      const [first, end] = [top + PAD, H - bottom - PAD];
      // The bottom menu lies over the page, so a part behind it has to come up first.
      const menu = document.querySelector("[data-floor]")?.getBoundingClientRect();
      const floor = menu?.height ? menu.top : H; // hidden on a computer, where the office has a side menu
      if (b.top >= first && b.bottom <= Math.min(end, floor - PAD) && (end - b.bottom >= need || b.top - first >= need)) return;
      const spare = end - first - b.height - need;
      scroller(el).scrollBy({ top: b.top - (first + Math.max(0, spare / 2)), behavior: still ? "instant" : "smooth" });
    };
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (!el?.isConnected || !el.offsetWidth) {
        // The screen refreshed itself and this part has gone, so there is nothing left to explain.
        el = target(tip.at);
        if (!el) return void (++gone > 30 && (cancelAnimationFrame(frame), lost.current()));
      }
      gone = 0;
      const { W, H, top, bottom, need } = room();
      const b = el.getBoundingClientRect();
      const round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20;
      // Kept on the screen, so the light never runs off the edge of a wide or tall part.
      const x = Math.max(4, b.left - PAD);
      const y = Math.max(4, b.top - PAD);
      const goal: Box = { x, y, w: Math.min(W - 4, b.right + PAD) - x, h: Math.max(0, Math.min(H - 4, b.bottom + PAD) - y), r: 0 };
      goal.r = Math.min(round + PAD, goal.w / 2, goal.h / 2);
      const old = (now.current ??= still ? goal : { x: goal.x - 40, y: goal.y - 40, w: goal.w + 80, h: goal.h + 80, r: goal.r + 40 });
      const k = still ? 1 : 1 - Math.exp(-Math.min(time - before, 60) / 85);
      before = time;
      const step = (key: keyof Box) => (Math.abs(goal[key] - old[key]) < 0.3 ? goal[key] : old[key] + (goal[key] - old[key]) * k);
      const c: Box = { x: step("x"), y: step("y"), w: step("w"), h: step("h"), r: step("r") };
      now.current = c;

      // The hole: a circle for each corner and two bars between them, cut out of the blur (.cx-guide-veil in connect.css).
      const d = 2 * c.r;
      const [right, low] = [c.x + c.w - d, c.y + c.h - d];
      const spots = [[c.x, c.y], [right, c.y], [c.x, low], [right, low], [c.x, c.y + c.r], [c.x + c.r, c.y]].map((p) => p.map((v) => `${v.toFixed(2)}px`).join(" "));
      const corner = `${d.toFixed(2)}px ${d.toFixed(2)}px`;
      const sizes = [corner, corner, corner, corner, `${c.w.toFixed(2)}px ${Math.max(0, c.h - d).toFixed(2)}px`, `${Math.max(0, c.w - d).toFixed(2)}px ${c.h.toFixed(2)}px`];
      const hole = spots.join() + sizes.join();
      if (veil.current && drawn !== hole) {
        drawn = hole;
        Object.assign(veil.current.style, { maskPosition: `0 0, ${spots.join(", ")}`, maskSize: `100% 100%, ${sizes.join(", ")}` });
        Object.assign(lit.current!.style, { transform: `translate(${c.x}px, ${c.y}px)`, width: `${c.w}px`, height: `${c.h}px`, borderRadius: `${c.r}px` });
      }

      // The words go under the lit part, or above it. Beside a very tall part there is no room, so they cover the end with more space.
      const under = H - bottom - goal.y - goal.h >= need - PAD;
      const over = !under && goal.y - top >= need - PAD;
      const box = card.current!;
      const cardTop = under ? goal.y + goal.h + GAP : over ? goal.y - GAP - box.offsetHeight : goal.y > H - goal.y - goal.h ? top + 8 : H - bottom - box.offsetHeight - 8;
      box.style.top = `${cardTop}px`;
      // On a computer the words stay near the lit part instead of in the middle of the screen.
      box.style.marginLeft = W >= 1024 ? `${Math.max(16, Math.min(W - box.offsetWidth - 16, goal.x + goal.w / 2 - box.offsetWidth / 2))}px` : "";
      box.dataset.side = under ? "under" : over ? "over" : "none";
      box.style.setProperty("--tip", `${Math.min(box.offsetWidth - 34, Math.max(34, goal.x + goal.w / 2 - box.offsetLeft))}px`);
    };
    place();
    frame = requestAnimationFrame(draw);
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
    };
  }, [tip]);

  const last = n === of - 1;
  return (
    <dialog ref={dialog} tabIndex={-1} aria-label={title} onCancel={(e) => { e.preventDefault(); skip(); }} className="cx-guide">
      <div ref={veil} className="cx-guide-veil" />
      <button ref={lit} type="button" tabIndex={-1} aria-hidden onClick={open} className="cx-guide-lit" />
      <div ref={card} aria-live="polite" className="cx-guide-card">
        <div key={tip.at} className="cx-guide-words rounded-[1.8rem] bg-sheet p-5 text-fg max-[350px]:p-4">
          <div className="flex items-start gap-3.5">
            <span aria-hidden className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900 max-[350px]:hidden"><AppIcon name="tap" size={24} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-semibold leading-tight text-fg">{title}</h2>
              <p className="mt-1.5 text-[16px] leading-snug text-fg/75">{text}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-3 max-[350px]:gap-2">
            {of > 1 ? (
              <span role="img" aria-label={t("Step {n} of {total}", { n: n + 1, total: of })} className="flex flex-1 gap-1.5 max-[350px]:gap-1">
                {Array.from({ length: of }, (_, i) => <span key={i} className={cx("h-2 rounded-full", i === n ? "w-5 bg-accent" : "w-2 bg-fg/20 dark:bg-fg/35 max-[350px]:w-1.5")} />)}
              </span>
            ) : <span className="flex-1" />}
            {!last ? <button type="button" onClick={skip} className="min-h-11 px-2 text-[15px] font-semibold text-fg/70 max-[350px]:px-1 max-[350px]:text-[14px]">{t("Skip")}</button> : null}
            <button type="button" onClick={next} className="btn btn-sm btn-navy min-w-24 max-[350px]:min-w-0">{last ? t("Got it") : t("Next")}</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** Under You > Help: brings every tip back. */
export function GuideRow({ who }: { who: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        try { localStorage.removeItem(keyOf(who)); } catch {}
        void forgetGuide().catch(() => {});
        window.dispatchEvent(new Event(AGAIN));
        router.push("/connect");
      }}
      className="leaf tap flex min-h-16 w-full items-center gap-3.5 p-3 text-start"
    >
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="tap" size={22} /></span>
      <span className="flex-1"><span className="block font-display text-[16px] font-semibold text-fg">{t("Show me around again")}</span><span className="block text-[14px] text-fg/65">{t("See the tips on each screen once more")}</span></span>
    </button>
  );
}
