"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { brand } from "@/lib/content";
import { Icon } from "./Icon";
import { CtaButton, cx } from "./ui";

const slides = [
  {
    src: "/images/hero-1.jpg",
    alt: "A friendly AngelCheck visitor sharing a conversation with an older woman in her bright living room",
    label: "A friendly face",
    caption: "Wellbeing visits & companionship",
    icon: "teacup" as const,
  },
  {
    src: "/images/hero-2.jpg",
    alt: "A visitor wearing photo ID chatting with an older woman on her sofa",
    label: "Peace of mind, close by",
    caption: "Assessed non-emergency welfare checks",
    icon: "doorbell" as const,
  },
  {
    src: "/images/hero-3.jpg",
    alt: "A woman waving to family on a video call from overseas",
    label: "Across every border",
    caption: "International family reassurance",
    icon: "globe" as const,
  },
];

const DURATION = 6500;

export function Hero() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0); // restarts progress animation

  const goTo = useCallback((n: number) => {
    setI((n + slides.length) % slides.length);
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => goTo(i + 1), DURATION);
    return () => clearTimeout(t);
  }, [i, paused, goTo, tick]);

  return (
    <section aria-roledescription="carousel" aria-label="AngelCheck introduction" className="p-2 sm:p-3">
      <div className="relative isolate flex min-h-[640px] flex-col overflow-hidden rounded-[1.6rem] bg-navy-900 sm:min-h-[720px] sm:rounded-[2rem] lg:h-[calc(100svh-1.5rem)] lg:max-h-[900px]">
        {slides.map((s, n) => (
          <div
            key={s.src}
            className={cx("absolute inset-0 -z-10 transition-opacity duration-[1400ms]", n === i ? "opacity-100" : "opacity-0")}
            aria-hidden={n !== i}
          >
            <Image
              src={s.src}
              alt={s.alt}
              fill
              priority={n === 0}
              sizes="100vw"
              className={cx("object-cover", n === i && "animate-kenburns")}
              key={n === i ? `${s.src}-${tick}` : s.src}
            />
          </div>
        ))}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950/75 via-navy-950/25 to-transparent" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy-950/45 via-transparent to-navy-950/35" />

        {/* Copy */}
        <div className="flex flex-1 flex-col justify-center px-6 pb-10 pt-32 sm:px-12 lg:px-16">
          <h1 className="animate-fade-up font-display text-[40px] font-medium leading-[1.08] text-white sm:text-[54px] lg:text-[64px]">
            <span className="flex items-center gap-6">
              <span className="sm:whitespace-nowrap">{brand.heroLine1}</span>
            </span>
            <span className="flex items-center gap-6">
              <span className="text-lime-400">{brand.heroLine2}</span>
              <span aria-hidden className="hidden h-px w-40 bg-lime-400/80 sm:block" />
            </span>
          </h1>
          <div className="mt-9 flex flex-wrap items-center gap-3 [animation-delay:150ms] animate-fade-up">
            <CtaButton href="/arrange-a-visit">Arrange a Visit</CtaButton>
            <CtaButton href="/services" variant="ghost" icon="arrowRight">
              Explore Our Services
            </CtaButton>
          </div>
        </div>

        {/* Vertical progress like the reference (01 — 03) */}
        <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-3 text-[11px] font-semibold text-white/80 sm:flex lg:right-10">
          <span>{String(i + 1).padStart(2, "0")}</span>
          <span className="relative h-28 w-[2px] overflow-hidden rounded bg-white/25">
            <span
              key={`${i}-${tick}-${paused}`}
              className={cx("absolute inset-0 origin-top bg-lime-400", !paused && "animate-progress")}
              style={paused ? { transform: "scaleY(1)" } : undefined}
            />
          </span>
          <span>{String(slides.length).padStart(2, "0")}</span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            className="mt-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/15"
          >
            <Icon name={paused ? "play" : "pause"} size={13} />
          </button>
        </div>

        {/* Three controls beneath: each tab switches the hero story */}
        <div className="px-4 pb-4 sm:px-12 sm:pb-7 lg:px-16">
          <div role="tablist" aria-label="Choose a story" className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 sm:grid sm:grid-cols-3">
            {slides.map((s, n) => (
              <button
                key={s.label}
                role="tab"
                aria-selected={n === i}
                onClick={() => goTo(n)}
                className={cx(
                  "group relative flex min-w-[250px] snap-start items-center gap-3 overflow-hidden rounded-[1.1rem] px-4 py-3.5 text-left backdrop-blur-md transition-all duration-500 sm:min-w-0",
                  n === i ? "bg-white text-navy-900" : "bg-white/15 text-white hover:bg-white/25",
                )}
              >
                <span
                  className={cx(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition",
                    n === i ? "bg-lime-500 text-navy-900" : "bg-white/15 text-lime-300",
                  )}
                >
                  <Icon name={s.icon} size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-[0.15em] opacity-70">{s.label}</span>
                  <span className="block truncate text-[13.5px] font-semibold">{s.caption}</span>
                </span>
                {n === i && !paused ? (
                  <span key={tick} className="absolute bottom-0 left-0 h-[3px] w-full origin-left animate-[progressX_6.5s_linear_both] bg-lime-500" />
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
