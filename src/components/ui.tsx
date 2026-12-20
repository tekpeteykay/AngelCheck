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

export function EmergencyBanner({ compact = false, tone = "lime" }: { compact?: boolean; tone?: "lime" | "navy" }) {
  return (
    <div
      role="note"
      aria-label="Important emergency information"
      className={cx(
        "flex gap-4 rounded-[1.5rem] p-5 sm:p-6",
        tone === "lime" ? "bg-lime-500 text-navy-900" : "bg-navy-800 text-white",
      )}
    >
      <span className={cx("mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone === "lime" ? "bg-navy-900 text-lime-400" : "bg-lime-500 text-navy-900")}>
        <Icon name="alert" size={20} />
      </span>
      <div>
        <p className="font-display text-[17px] font-semibold">Important emergency information</p>
        <p className={cx("mt-1.5 leading-relaxed", compact ? "text-[14px]" : "text-[15px]", tone === "lime" ? "text-navy-900/85" : "text-white/80")}>
          {compact ? (
            <>
              AngelCheck is not an emergency service. If someone may be in immediate danger, call{" "}
              <a className="font-semibold underline underline-offset-2" href="tel:999">999</a>. For non-emergency police assistance call{" "}
              <a className="font-semibold underline underline-offset-2" href="tel:101">101</a>.
            </>
          ) : (
            <>
              AngelCheck is not an emergency response service, police service or missing-person investigation agency. If someone may be in immediate danger, call{" "}
              <a className="font-semibold underline underline-offset-2" href="tel:999">999</a>. For non-emergency police assistance call{" "}
              <a className="font-semibold underline underline-offset-2" href="tel:101">101</a>; do not delay a missing-person report. We cannot force entry, trace people, or disclose whereabouts without a lawful basis.
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export function ScopeNote({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <div className={cx("rounded-[1.5rem] border p-5 sm:p-6", tone === "light" ? "border-navy-800/10 bg-white/70" : "border-white/15 bg-white/5 text-white")}>
      <p className={cx("text-[11px] font-semibold uppercase tracking-[0.16em]", tone === "light" ? "text-navy-700" : "text-lime-400")}>Scope of Phase 1</p>
      <p className={cx("mt-2 text-[15px] leading-relaxed", tone === "light" ? "text-navy-900/75" : "text-white/80")}>
        Non-clinical support only. No bathing, dressing, toileting, no medication administration or clinical treatment. Future regulated personal care is a separate phase and cannot start before required registration and readiness.
      </p>
    </div>
  );
}
