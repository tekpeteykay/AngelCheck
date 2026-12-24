import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Mini, VisitView } from "@/lib/app/visits";
import { clock, friendlyDay } from "@/lib/app/time";
import { initials, minutesLabel, statusLabel, type VisitStatus } from "@/lib/app/words";
import { photoFocus } from "@/lib/photo-focus";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";

export { cx };

export const photoUrl = (name: string) => `/connect/photo/${name}`;

/** Round picture, or the person's initials on a brand colour. */
export function Avatar({ who, size = 44, className }: { who: Pick<Mini, "name" | "photo" | "id">; size?: number; className?: string }) {
  const tones = ["bg-navy-800 text-lime-400", "bg-lime-500 text-navy-900", "bg-indigo-brand text-white", "bg-royal text-white"];
  const tone = tones[parseInt(who.id.slice(0, 2), 16) % tones.length] ?? tones[0];
  return (
    <span className={cx("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold", !who.photo && tone, className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {/* Private photos need the sign-in cookie, so they skip the image optimiser. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {who.photo ? <img src={photoUrl(who.photo)} alt="" className="h-full w-full object-cover" style={{ objectPosition: "50% 25%" }} /> : initials(who.name)}
    </span>
  );
}

export function Cover({ src, priority, sizes = "480px" }: { src: string; priority?: boolean; sizes?: string }) {
  // Two copies: the photo, and a blurred one that fades in towards the bottom.
  if (src.startsWith("/connect/")) {
    const style = { objectPosition: "50% 20%" };
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="melt-photo" style={style} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="melt-soft"><img src={src} alt="" className="melt-photo" style={style} /></span>
      </>
    );
  }
  const style = { objectPosition: photoFocus(src).tall };
  return (
    <>
      <Image src={src} alt="" fill sizes={sizes} priority={priority} className="melt-photo" style={style} />
      <span className="melt-soft"><Image src={src} alt="" fill sizes="96px" className="melt-photo" style={style} /></span>
    </>
  );
}
/** The blurred light under a photo card. */
export function Glow({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src.startsWith("/connect/")) return <img src={src} alt="" className="glow-light" />;
  return <Image src={src} alt="" width={64} height={80} className="glow-light" />;
}

export function Status({ status, late, glass }: { status: VisitStatus; late?: boolean; glass?: boolean }) {
  const live = status === "on_way" || status === "arrived";
  const icon: Partial<Record<VisitStatus, AppIconName>> = { requested: "clock", confirmed: "tick", finished: "heartCheck", no_answer: "alert", cancelled: "close" };
  const solid: Record<VisitStatus, string> = {
    requested: "bg-[#fff1cf] text-[#6b4a00]",
    confirmed: "bg-lime-300 text-navy-900",
    on_way: "bg-navy-800 text-white",
    arrived: "bg-navy-800 text-white",
    finished: "bg-mist-200 text-navy-900",
    no_answer: "bg-[#fde3e3] text-[#8f1d22]",
    cancelled: "bg-black/5 text-navy-900/70",
  };
  return (
    <span className={cx("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold", glass ? "glass-chip" : solid[status])}>
      {live ? <span className="live-dot mx-0.5" /> : <AppIcon name={late ? "clock" : icon[status]!} size={15} className={glass ? "text-lime-400" : undefined} />}
      {late && status === "confirmed" ? "Running a little late" : statusLabel[status]}
    </span>
  );
}

export function Heading({ children, action }: { children: ReactNode; action?: { href: string; text: string } }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <h2 className="text-[20px] font-semibold leading-tight text-navy-900">{children}</h2>
      {action ? (
        <Link href={action.href} className="tap -my-2 inline-flex min-h-11 items-center text-[14px] font-semibold text-navy-700">
          {action.text}
        </Link>
      ) : null}
    </div>
  );
}

/** Top of an inner screen: back button, title, and something on the right. */
export function Top({ title, back, right, sub }: { title: string; back?: string; right?: ReactNode; sub?: string }) {
  return (
    <header className="cx-top flex items-center gap-3 pb-5">
      {back ? (
        <Link href={back} aria-label="Back" className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy-900">
          <AppIcon name="chevronLeft" size={22} />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className={cx("truncate font-semibold leading-tight text-navy-900", back ? "text-[20px]" : "text-[30px]")}>{title}</h1>
        {sub ? <p className="truncate text-[14px] text-navy-900/65">{sub}</p> : null}
      </div>
      {right}
    </header>
  );
}

export function Empty({ icon, title, text, children }: { icon: AppIconName; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="glass flex flex-col items-center rounded-[2rem] px-6 py-10 text-center">
      <span className="mist-lime inline-flex h-16 w-16 items-center justify-center rounded-full text-navy-900">
        <AppIcon name={icon} size={28} />
      </span>
      <h2 className="mt-5 text-[21px] font-semibold text-navy-900">{title}</h2>
      <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-navy-900/70">{text}</p>
      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  );
}

/** One visit in a list. */
export function VisitRow({ v, show = "person", href }: { v: VisitView; show?: "person" | "both"; href?: string }) {
  const face = show === "person" && v.staff ? v.staff : v.person;
  return (
    <Link href={href ?? `/connect/visits/${v.id}`} className="leaf tap flex items-center gap-3.5 p-3.5">
      <Avatar who={face} size={50} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-[16.5px] font-semibold text-navy-900">{show === "both" ? v.person.name : v.title}</span>
        <span className="mt-0.5 block truncate text-[14px] text-navy-900/65">
          {friendlyDay(v.starts_at)}, {clock(v.starts_at)}
          {show === "both" ? ` · ${v.staff ? v.staff.first : "No visitor yet"}` : v.staff ? ` · ${v.staff.first}` : ""}
        </span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <Status status={v.status} late={v.late} />
          {v.payment === "due" ? <span className="inline-flex h-8 items-center rounded-full bg-[#fff1cf] px-3 text-[13px] font-semibold text-[#6b4a00]">To pay</span> : null}
        </span>
      </span>
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mist text-navy-900">
        <AppIcon name="chevronRight" size={18} />
      </span>
    </Link>
  );
}

const steps: { status: VisitStatus; label: string }[] = [
  { status: "requested", label: "Booked" },
  { status: "confirmed", label: "Confirmed" },
  { status: "on_way", label: "On the way" },
  { status: "arrived", label: "Visiting" },
  { status: "finished", label: "Finished" },
];
const reached = (s: VisitStatus) => Math.max(0, steps.findIndex((x) => x.status === s));

/** Five short bars: how far along a visit is. */
export function StepBars({ status, dark }: { status: VisitStatus; dark?: boolean }) {
  const at = reached(status);
  const live = status === "on_way" || status === "arrived";
  return (
    <div role="img" aria-label={`Step ${at + 1} of ${steps.length}: ${steps[at].label}`} className="flex gap-1.5">
      {steps.map((s, i) => (
        <span key={s.status} className={cx("h-1.5 flex-1 rounded-full", i === at && live ? "bar-now" : i <= at ? "bg-lime-500" : dark ? "bg-white/30" : "bg-navy-900/12")} />
      ))}
    </div>
  );
}

/** The whole story of a visit, step by step, with the times. */
export function Timeline({ v }: { v: VisitView }) {
  const at = reached(v.status);
  const name = v.staff?.first ?? "Your visitor";
  const to = v.person.me ? "you" : v.person.first;
  const words: Record<string, [string, string]> = {
    requested: ["Booked", v.status === "requested" ? "We’re finding the right visitor" : "We have your booking"],
    confirmed: [v.staff ? `${name} is coming` : "Visitor confirmed", `${friendlyDay(v.starts_at)} at ${clock(v.starts_at)}`],
    on_way: ["On the way", v.status === "on_way" && v.eta ? `About ${v.eta} minutes away` : `${name} set off to see ${to}`],
    arrived: [v.person.me ? "Here with you" : `With ${to}`, v.near ? "Arrived at the right address" : `The visit is ${minutesLabel(v.minutes)}`],
    finished: ["Finished", v.update ? "The update is ready to read" : v.status === "finished" ? "The full update is coming soon" : "You’ll get an update here"],
  };
  return (
    <ol>
      {steps.map((s, i) => {
        const done = i < at || v.status === "finished";
        const nowStep = i === at && v.status !== "finished";
        const time = v.times[s.status];
        return (
          <li key={s.status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 ? <span className={cx("absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 rounded", i < at ? "bg-lime-500" : "bg-navy-900/10")} /> : null}
            <span className={cx("relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full", done ? "bg-lime-500 text-navy-900" : nowStep ? "bg-navy-800 text-lime-400" : "bg-navy-900/[0.07] text-navy-900/45")}>
              {done ? <AppIcon name="tick" size={18} /> : nowStep ? <span className="live-dot" /> : <span className="h-2 w-2 rounded-full bg-current" />}
            </span>
            <span className={cx("min-w-0 flex-1 pt-1", !done && !nowStep && "opacity-60")}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-display text-[16.5px] font-semibold text-navy-900">{words[s.status][0]}</span>
                {time && i <= at && i > 1 ? <span className="text-[14px] tabular-nums text-navy-900/60">{clock(time)}</span> : null}
              </span>
              <span className="block text-[14.5px] text-navy-900/65">{words[s.status][1]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5 text-lime-600" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <AppIcon key={n} name="star" size={size} fill={n <= Math.round(value)} className={n <= Math.round(value) ? "" : "opacity-40"} />
      ))}
    </span>
  );
}

/** The white pill with a lime mist inside, for a rating. */
export function RatingPill({ rating, count }: { rating: number | null; count: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 rounded-full bg-white p-1 pr-4 text-navy-900 shadow-sm">
      <span className="mist-lime inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[15px] font-bold">
        {rating ? rating.toFixed(1) : "New"} <AppIcon name="star" size={14} fill />
      </span>
      <span className="text-[13.5px] font-medium">{rating ? `from ${count} ${count === 1 ? "visit" : "visits"}` : "No ratings yet"}</span>
    </span>
  );
}

export function Fact({ icon, label, children }: { icon: AppIconName; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3.5 py-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mist text-navy-800">
        <AppIcon name={icon} size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] text-navy-900/60">{label}</p>
        <div className="whitespace-pre-line break-words text-[15.5px] leading-snug text-navy-900">{children}</div>
      </div>
    </div>
  );
}

export function LinkRow({ href, icon, title, sub, right }: { href: string; icon?: AppIconName; title: string; sub?: string; right?: ReactNode }) {
  return (
    <Link href={href} className="leaf tap flex min-h-16 items-center gap-3.5 p-3">
      {icon ? (
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist text-navy-800">
          <AppIcon name={icon} size={21} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[16px] font-semibold text-navy-900">{title}</span>
        {sub ? <span className="block text-[14px] leading-snug text-navy-900/65">{sub}</span> : null}
      </span>
      {right ?? <AppIcon name="chevronRight" size={19} className="text-navy-900/50" />}
    </Link>
  );
}
