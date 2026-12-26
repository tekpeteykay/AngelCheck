"use client";

// LiquidButton: a pill button with a separate round arrow button beside it.
// When it scrolls into view, the round button pours out of the pill like a drop
// of liquid pulling away, stretches, then settles in its place.
// The liquid neck is drawn with the "ac-goo" SVG filter (see GooFilter below,
// rendered once in the root layout) on a background layer only, so the text
// and arrow stay sharp.

import Link from "@/components/Link";
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type LiquidButtonProps = {
  /** A link when href is given, otherwise a <button>. */
  href?: string;
  children: ReactNode;
  variant?: "lime" | "navy" | "white" | "ghost";
  /** sm = 40px, md = 48px, lg = 48px with wider padding (form buttons). */
  size?: "md" | "sm" | "lg";
  icon?: IconName;
  /** Replaces the arrow icon (e.g. a spinner while sending). */
  iconNode?: ReactNode;
  /** Colour of the arrow, when it should differ from the text colour. */
  iconClassName?: string;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  formAction?: string;
  /** The name the app's guide finds this button by (lib/app/guide.ts). */
  "data-guide"?: string;
};

function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function LiquidButton({ href, children, variant = "lime", size = "md", icon = "arrowUpRight", iconNode, iconClassName, className, type = "button", disabled, onClick, formAction, "data-guide": guide }: LiquidButtonProps) {
  const ref = useRef<HTMLElement>(null);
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
    const mounted = performance.now();
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        // Wait for the section's own soft reveal (rise + blur, 1.6s) to mostly finish,
        // so the pour is clearly visible rather than hidden under the fade.
        const onScreenAtLoad = performance.now() - mounted < 400;
        t = setTimeout(() => setState("pouring"), onScreenAtLoad ? 1100 : 750);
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
  const pad = { sm: "h-10 px-5 text-[13.5px]", md: "h-12 px-6 text-[14.5px]", lg: "h-12 px-7 text-[15px]" }[size];
  const dot = size === "sm" ? "h-10 w-10" : "h-12 w-12";
  // See-through buttons can't use the goo filter (it needs solid colour), so they just glide out.
  const goo = variant !== "ghost";

  const inner = (
    <>
      {/* background shapes (filtered while pouring) */}
      <span aria-hidden className={cx("liquid-bg absolute inset-0 -z-10 flex items-center gap-1", goo && "liquid-goo")}>
        <span className={cx("inline-flex items-center rounded-full font-semibold text-transparent transition-colors", pad, tone)}>{children}</span>
        <span className={cx("liquid-dot relative inline-flex rounded-full transition-colors", dot, tone)}>
          {goo ? <span className={cx("liquid-drop absolute rounded-full", tone)} /> : null}
        </span>
      </span>
      {/* content */}
      <span className={cx("inline-flex items-center rounded-full font-semibold", pad, ink)}>{children}</span>
      <span className={cx("liquid-dot inline-flex items-center justify-center rounded-full", dot, iconClassName || ink)}>
        <span className="liquid-icon inline-flex transition-transform duration-300 group-hover:rotate-45">
          {iconNode ?? <Icon name={icon} size={size === "sm" ? 18 : 20} />}
        </span>
      </span>
    </>
  );
  const cls = cx("liquid-btn group relative isolate inline-flex items-center gap-1 disabled:opacity-70", `is-${state}`, className);
  const onEnd = (e: { animationName: string }) => {
    if (e.animationName === "liquid-pour") setState("done");
  };

  if (href) {
    return (
      <Link ref={ref as React.Ref<HTMLAnchorElement>} href={href} data-guide={guide} onAnimationEnd={onEnd} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button ref={ref as React.Ref<HTMLButtonElement>} type={type} disabled={disabled} onClick={onClick} formAction={formAction} data-guide={guide} onAnimationEnd={onEnd} className={cls}>
      {inner}
    </button>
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
