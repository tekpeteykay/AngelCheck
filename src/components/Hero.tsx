"use client";

import { Media } from "@/components/Media";
import { useCallback, useEffect, useRef, useState, type TouchEvent as RTouchEvent } from "react";
import type { Content } from "@/lib/cms/defaults";
import { isRtl } from "@/lib/i18n/config";
import { Icon, type IconName } from "./Icon";
import { useLang, useT } from "./Language";
import { Cta, cx } from "./ui";

export function Hero({ hero }: { hero: Content["home"]["hero"] }) {
  const t = useT();
  // Cards run right to left in Arabic, so sideways positions and swipes are mirrored.
  const flow = isRtl(useLang()) ? -1 : 1;
  const slides = hero.slides.filter((s) => s.image);
  const DURATION = Math.max(2, hero.slideSeconds || 6.5) * 1000;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0); // restarts progress animation

  const goTo = useCallback((n: number) => {
    setI((n + slides.length) % Math.max(1, slides.length));
    setTick((t) => t + 1);
  }, [slides.length]);

  // Phone: the cards sit on a track that slides so the active card is pushed into view.
  const viewRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ x: number; y: number; id: number; horizontal: boolean | null; moved: boolean; last: number } | null>(null);

  useEffect(() => {
    const measure = () => {
      const view = viewRef.current;
      const track = trackRef.current;
      const card = track?.children[i] as HTMLElement | undefined;
      if (!view || !track || !card) return;
      const max = Math.max(0, track.scrollWidth - view.clientWidth);
      const first = track.children[0] as HTMLElement;
      setOffset(flow * Math.min(flow * (card.offsetLeft - first.offsetLeft), max));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [i, slides.length, flow]);

  const onDown = (e: RTouchEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 640 || e.touches.length !== 1) return;
    const p = e.touches[0];
    gesture.current = { x: p.clientX, y: p.clientY, id: p.identifier, horizontal: null, moved: false, last: p.clientX };
  };
  const onMove = (e: RTouchEvent<HTMLDivElement>) => {
    const g = gesture.current;
    const t = g && Array.from(e.touches).find((x) => x.identifier === g.id);
    if (!g || !t) return;
    g.last = t.clientX;
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (g.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) g.horizontal = Math.abs(dx) > Math.abs(dy);
    if (!g.horizontal) return;
    g.moved = true;
    // a little resistance at the ends
    const forward = dx * flow < 0;
    const atEdge = forward ? i === slides.length - 1 : i === 0;
    setDrag(atEdge ? dx * 0.3 : dx);
  };
  const onUp = () => {
    const g = gesture.current;
    if (!g) return;
    const dx = (g.last - g.x) * flow;
    gesture.current = null;
    setDrag(null);
    if (!g.moved) return;
    if (dx < -45 && i < slides.length - 1) goTo(i + 1);
    else if (dx > 45 && i > 0) goTo(i - 1);
    // stop the tap that ends a swipe from also selecting a card
    const stop = (ev: Event) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    window.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 50);
  };

  useEffect(() => {
    if (paused || drag !== null || slides.length < 2) return;
    const t = setTimeout(() => goTo(i + 1), DURATION);
    return () => clearTimeout(t);
  }, [i, paused, goTo, tick, DURATION, slides.length, drag]);

  return (
    <section aria-roledescription="carousel" aria-label={t("AngelCheck introduction")} className="p-2 sm:p-3">
      <div className="hero-fill relative isolate flex flex-col overflow-hidden rounded-[1.6rem] bg-navy-900 sm:rounded-[2rem] lg:max-h-[900px]">
        {slides.map((s, n) => (
          <div
            key={s.image + n}
            className={cx("absolute inset-0 -z-10 transition-opacity duration-[1400ms]", n === i ? "opacity-100" : "opacity-0")}
            aria-hidden={n !== i}
          >
            <Media
              src={s.image}
              alt={s.imageAlt}
              priority={n === 0}
              sizes="100vw"
              tall="phone"
              className={cx("object-cover", n === i && "animate-kenburns")}
              key={n === i ? `${s.image}-${tick}` : s.image}
            />
          </div>
        ))}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950/75 via-navy-950/25 to-transparent" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy-950/45 via-transparent to-navy-950/35" />

        {/* Copy */}
        <div className="flex flex-1 flex-col justify-center px-6 pb-8 pt-28 sm:px-12 sm:pb-10 sm:pt-32 lg:px-16">
          <h1 className="animate-fade-up font-display text-[40px] font-medium leading-[1.08] text-white sm:text-[54px] lg:text-[64px]">
            <span className="flex items-center gap-6">
              <span className="sm:pe-8">{hero.line1}</span>
            </span>
            <span className="flex items-center gap-6">
              <span className="text-lime-400">{hero.line2}</span>
              <span aria-hidden className="hidden h-px w-40 bg-lime-400/80 sm:block" />
            </span>
          </h1>
          <div className="mt-9 flex flex-wrap items-center gap-3 [animation-delay:150ms] animate-fade-up">
            <Cta c={hero.primary} />
            <Cta c={hero.secondary} variant="ghost" icon="arrowRight" />
          </div>
        </div>

        {/* Vertical progress like the reference (01 — 03) */}
        <div className="absolute end-6 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-3 text-[11px] font-semibold text-white/80 sm:flex lg:end-10">
          <span>{String(i + 1).padStart(2, "0")}</span>
          <span className="relative h-28 w-[2px] overflow-hidden rounded bg-white/25">
            <span
              key={`${i}-${tick}-${paused}`}
              className={cx("absolute inset-0 origin-top bg-lime-400", !paused && "animate-progress")}
              style={paused ? { transform: "scaleY(1)" } : { animationDuration: `${DURATION}ms` }}
            />
          </span>
          <span>{String(slides.length).padStart(2, "0")}</span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Play slideshow") : t("Pause slideshow")}
            className="mt-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/15"
          >
            <Icon name={paused ? "play" : "pause"} size={13} />
          </button>
        </div>

        {/* Three controls beneath: each tab switches the hero story */}
        <div className="px-4 pb-4 sm:px-12 sm:pb-7 lg:px-16">
          <div
            ref={viewRef}
            onTouchStart={onDown}
            onTouchMove={onMove}
            onTouchEnd={onUp}
            onTouchCancel={onUp}
            className="-mx-1 touch-pan-y overflow-hidden px-1 sm:overflow-visible"
          >
          <div
            ref={trackRef}
            role="tablist"
            aria-label={t("Choose a story")}
            className={cx("hero-track flex gap-3 sm:grid sm:grid-cols-3", drag !== null && "is-dragging")}
            style={{ transform: `translate3d(${-offset + (drag ?? 0)}px,0,0)` }}
          >
            {slides.map((s, n) => (
              <button
                key={s.label + n}
                role="tab"
                aria-selected={n === i}
                onClick={() => goTo(n)}
                className={cx(
                  "group relative flex w-[82%] shrink-0 items-center gap-3 overflow-hidden rounded-[1.1rem] px-4 py-3.5 text-start backdrop-blur-md transition-[background-color,color,transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-auto sm:scale-100 sm:opacity-100",
                  n === i ? "bg-white text-navy-900" : "scale-[0.94] bg-white/15 text-white opacity-80 hover:bg-white/25",
                )}
              >
                <span
                  className={cx(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition",
                    n === i ? "bg-lime-500 text-navy-900" : "bg-white/15 text-lime-300",
                  )}
                >
                  <Icon name={s.icon as IconName} size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-[0.15em] opacity-70">{s.label}</span>
                  <span className="block truncate text-[13.5px] font-semibold">{s.caption}</span>
                </span>
                {n === i && !paused ? (
                  <span key={tick} style={{ animationDuration: `${DURATION}ms` }} className="absolute bottom-0 start-0 h-[3px] w-full origin-left animate-[progressX_linear_both] bg-lime-500" />
                ) : null}
              </button>
            ))}
          </div>
          </div>
          {slides.length > 1 ? (
            <div className="mt-3 flex justify-center gap-1.5 sm:hidden" aria-hidden>
              {slides.map((_, n) => (
                <span key={n} className={cx("h-1.5 rounded-full transition-all duration-500", n === i ? "w-5 bg-lime-500" : "w-1.5 bg-white/40")} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <style>{`@keyframes progressX{from{transform:scaleX(0)}to{transform:scaleX(1)}}`}</style>
    </section>
  );
}
