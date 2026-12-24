"use client";

import { Media } from "@/components/Media";
import { useCallback, useEffect, useState } from "react";
import type { Content } from "@/lib/cms/defaults";
import { Icon, type IconName } from "./Icon";
import { useT } from "./Language";
import { Cta, cx } from "./ui";

export function Hero({ hero }: { hero: Content["home"]["hero"] }) {
  const t = useT();
  const slides = hero.slides.filter((s) => s.image);
  const DURATION = Math.max(2, hero.slideSeconds || 6.5) * 1000;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0); // restarts progress animation

  const goTo = useCallback((n: number) => {
    setI((n + slides.length) % Math.max(1, slides.length));
    setTick((t) => t + 1);
  }, [slides.length]);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setTimeout(() => goTo(i + 1), DURATION);
    return () => clearTimeout(t);
  }, [i, paused, goTo, tick, DURATION, slides.length]);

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
        {/* Phone: the copy sits at the bottom, below the faces, so darken the photo behind it */}
        <div className="absolute inset-x-0 bottom-0 -z-10 h-3/5 bg-gradient-to-t from-navy-950/85 via-navy-950/50 to-transparent sm:hidden" />

        {/* Copy */}
        <div className="flex flex-1 flex-col justify-end px-6 pb-7 pt-28 sm:justify-center sm:px-12 sm:pb-10 sm:pt-32 lg:px-16">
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

        {/* Three controls beneath (not on phones): each tab switches the hero story */}
        <div className="hidden sm:block sm:px-12 sm:pb-7 lg:px-16">
          <div role="tablist" aria-label={t("Choose a story")} className="grid grid-cols-3 gap-3">
            {slides.map((s, n) => (
              <button
                key={s.label + n}
                role="tab"
                aria-selected={n === i}
                onClick={() => goTo(n)}
                className={cx(
                  "group relative flex items-center gap-3 overflow-hidden rounded-[1.1rem] px-4 py-3.5 text-start backdrop-blur-md transition-[background-color,color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  n === i ? "bg-white text-navy-900" : "bg-white/15 text-white hover:bg-white/25",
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
      </div>
      <style>{`@keyframes progressX{from{transform:scaleX(0)}to{transform:scaleX(1)}}`}</style>
    </section>
  );
}
