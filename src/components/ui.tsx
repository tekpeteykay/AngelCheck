import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mx-auto w-full max-w-[1240px] px-5 sm:px-8", className)}>{children}</div>;
}

/** Small rounded label, like "SERVICES" in the reference. */
export function Tag({ children, tone = "light", className }: { children: ReactNode; tone?: "light" | "dark" | "lime"; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em]",
        tone === "light" && "border-navy-800/15 bg-white/70 text-navy-800",
        tone === "dark" && "border-white/20 bg-white/5 text-white/85",
        tone === "lime" && "border-navy-800/20 bg-lime-300/60 text-navy-900",
        className,
      )}
    >
      {children}
    </span>
  );
}

type CtaProps = {
  href: string;
  children: ReactNode;
  variant?: "lime" | "navy" | "white" | "ghost";
  size?: "md" | "sm";
  icon?: IconName;
  className?: string;
};

/** Pill + separate circle arrow, matching the reference "Free Consultation" button. */
export function CtaButton({ href, children, variant = "lime", size = "md", icon = "arrowUpRight", className }: CtaProps) {
  const tone = {
    lime: "bg-lime-500 text-navy-900 group-hover:bg-lime-400",
    navy: "bg-navy-800 text-white group-hover:bg-navy-700",
    white: "bg-white text-navy-900 group-hover:bg-lime-300",
    ghost: "bg-white/10 text-white border border-white/25 backdrop-blur group-hover:bg-white/20",
  }[variant];
  const pad = size === "md" ? "h-12 px-6 text-[14.5px]" : "h-10 px-5 text-[13.5px]";
  const dot = size === "md" ? "h-12 w-12" : "h-10 w-10";
  return (
    <Link href={href} className={cx("group inline-flex items-center gap-1", className)}>
      <span className={cx("inline-flex items-center rounded-full font-semibold transition-colors", pad, tone)}>{children}</span>
      <span
        className={cx(
          "inline-flex items-center justify-center rounded-full transition-all duration-300 group-hover:rotate-45",
          dot,
          tone,
        )}
      >
        <Icon name={icon} size={size === "md" ? 20 : 18} />
      </span>
    </Link>
  );
}

export function ArrowCircle({ tone = "white", className }: { tone?: "white" | "lime" | "navy"; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:rotate-45",
        tone === "white" && "bg-white text-navy-900 shadow-sm",
        tone === "lime" && "bg-lime-500 text-navy-900",
        tone === "navy" && "bg-navy-800 text-lime-400",
        className,
      )}
    >
      <Icon name="arrowUpRight" size={18} />
    </span>
  );
}

export function IconBadge({ name, tone = "lime", size = "md" }: { name: IconName; tone?: "lime" | "navy" | "white"; size?: "md" | "lg" }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        size === "md" ? "h-11 w-11" : "h-14 w-14",
        tone === "lime" && "bg-lime-500 text-navy-900",
        tone === "navy" && "bg-navy-800 text-lime-400",
        tone === "white" && "bg-white text-navy-800",
      )}
    >
      <Icon name={name} size={size === "md" ? 21 : 26} />
    </span>
  );
}

export function SectionHeading({
  tag,
  title,
  lead,
  tone = "light",
  align = "center",
  className,
}: {
  tag?: string;
  title: ReactNode;
  lead?: ReactNode;
  tone?: "light" | "dark";
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div className={cx(align === "center" ? "mx-auto text-center" : "", "max-w-3xl", className)}>
      {tag ? <Tag tone={tone === "dark" ? "dark" : "light"}>{tag}</Tag> : null}
      <h2
        className={cx(
          "mt-5 text-balance text-[30px] font-medium leading-[1.12] sm:text-[42px]",
          tone === "dark" ? "text-white" : "text-navy-900",
        )}
      >
        {title}
      </h2>
      {lead ? (
        <p className={cx("mt-5 text-[16.5px] leading-relaxed", tone === "dark" ? "text-white/75" : "text-navy-900/70")}>{lead}</p>
      ) : null}
    </div>
  );
}

/** A CMS button ({ text, href }). Renders nothing when the text is empty. */
export function Cta({ c, ...rest }: { c: { text: string; href: string } } & Omit<CtaProps, "href" | "children">) {
  if (!c?.text) return null;
  return (
    <CtaButton href={c.href || "/"} {...rest}>
      {c.text}
    </CtaButton>
  );
}
