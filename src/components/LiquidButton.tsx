"use client";

// LiquidButton: a pill button with a separate round arrow button beside it.
// When it scrolls into view, the round button pours out of the pill like a drop
// of liquid pulling away, stretches, then settles in its place.
// The liquid neck is drawn with the "ac-goo" SVG filter (see GooFilter below,
// rendered once in the root layout) on a background layer only, so the text
// and arrow stay sharp.

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type LiquidButtonProps = {
  href: string;
  children: ReactNode;
  variant?: "lime" | "navy" | "white" | "ghost";
  size?: "md" | "sm";
  icon?: IconName;
  className?: string;
};

function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function LiquidButton({ href, children, variant = "lime", size = "md", icon = "arrowUpRight", className }: LiquidButtonProps) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [state, setState] = useState<"idle" | "ready" | "pouring" | "done">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Only tuck the arrow away if the button is still below the fold; buttons already
    // on screen at load pour straight away.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState("ready");
    let t: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        t = setTimeout(() => setState("pouring"), 350);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (t) clearTimeout(t);
    };
  }, []);

  const tone = {
    lime: "bg-lime-500 group-hover:bg-lime-400",
    navy: "bg-navy-800 group-hover:bg-navy-700",
    white: "bg-white group-hover:bg-lime-300",
    ghost: "bg-white/10 border border-white/25 backdrop-blur group-hover:bg-white/20",
  }[variant];
  const ink = variant === "navy" || variant === "ghost" ? "text-white" : "text-navy-900";
  const pad = size === "md" ? "h-12 px-6 text-[14.5px]" : "h-10 px-5 text-[13.5px]";
  const dot = size === "md" ? "h-12 w-12" : "h-10 w-10";
  // See-through buttons can't use the goo filter (it needs solid colour), so they just glide out.
  const goo = variant !== "ghost";

  return (
    <Link
      ref={ref}
      href={href}
      onAnimationEnd={(e) => {
        if (e.animationName === "liquid-pour") setState("done");
      }}
      className={cx("liquid-btn group relative isolate inline-flex items-center gap-1", `is-${state}`, className)}
    >
      {/* background shapes (filtered while pouring) */}
      <span aria-hidden className={cx("liquid-bg absolute inset-0 -z-10 flex items-center gap-1", goo && "liquid-goo")}>
        <span className={cx("inline-flex items-center rounded-full font-semibold text-transparent transition-colors", pad, tone)}>{children}</span>
        <span className={cx("liquid-dot relative inline-flex rounded-full transition-colors", dot, tone)}>
          {goo ? <span className={cx("liquid-drop absolute rounded-full", tone)} /> : null}
        </span>
      </span>
      {/* content */}
      <span className={cx("inline-flex items-center rounded-full font-semibold", pad, ink)}>{children}</span>
      <span className={cx("liquid-dot inline-flex items-center justify-center rounded-full", dot, ink)}>
        <span className="liquid-icon inline-flex transition-transform duration-300 group-hover:rotate-45">
          <Icon name={icon} size={size === "md" ? 20 : 18} />
        </span>
      </span>
    </Link>
  );
}

/** The SVG filter that makes the liquid neck. Render once, in the root layout. */
export function GooFilter() {
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }}>
      <defs>
        <filter id="ac-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}
