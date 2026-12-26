"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { Mini, VisitView } from "@/lib/app/visits";
import { clock, dayKey, friendlyTime } from "@/lib/app/time";
import { initials, minutesLabel, photoUrl, statusLabel, type VisitStatus } from "@/lib/app/words";
import { photoFocus } from "@/lib/photo-focus";
import { cx } from "../ui";
import { AppIcon, type AppIconName } from "./AppIcon";
import { ChangeVisit } from "./ClientVisit";
import { SwipeRow } from "./SwipeRow";
import { useT } from "../Language";
import { say } from "@/lib/i18n/translate";

export { cx };

/** Round picture, or the person's initials on a brand colour. */
export function Avatar({ who, size = 44, className }: { who: Pick<Mini, "name" | "photo" | "id">; size?: number; className?: string }) {
  const tones = ["bg-pick text-lime-400", "bg-lime-500 text-navy-900", "bg-indigo-brand text-white dark:bg-[#4d47ab]", "bg-royal text-white"];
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
  const t = useT();
  const live = status === "on_way" || status === "arrived";
  const icon: Partial<Record<VisitStatus, AppIconName>> = { requested: "clock", confirmed: "tick", finished: "heartCheck", no_answer: "alert", cancelled: "close" };
  const solid: Record<VisitStatus, string> = {
    requested: "bg-warn text-warn-fg",
    confirmed: "bg-ok text-ok-fg",
    on_way: "bg-pick text-white",
    arrived: "bg-pick text-white",
    finished: "bg-well-2 text-fg",
    no_answer: "bg-bad-soft text-bad",
    cancelled: "bg-fg/5 text-fg/70",
  };
  return (
    <span className={cx("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold", glass ? "glass-chip" : solid[status])}>
      {live ? <span className="live-dot mx-0.5" /> : <AppIcon name={late ? "clock" : icon[status]!} size={15} className={glass ? "text-lime-400" : undefined} />}
      {late && status === "confirmed" ? t("Running a little late") : t(statusLabel[status])}
    </span>
  );
}

export function Heading({ children, action }: { children: ReactNode; action?: { href: string; text: string } }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <h2 className="text-[20px] font-semibold leading-tight text-fg">{children}</h2>
      {action ? (
        <Link href={action.href} className="tap -my-2 inline-flex min-h-11 items-center text-[14px] font-semibold text-link">
          {action.text}
        </Link>
      ) : null}
    </div>
  );
}

/** Top of an inner screen: back button, title, and something on the right. */
export function Top({ title, back, right, sub }: { title: string; back?: string; right?: ReactNode; sub?: string }) {
  const t = useT();
  return (
    <header className="cx-top flex items-center gap-3 pb-5">
      {back ? (
        <Link href={back} aria-label={t("Back")} className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg">
          <AppIcon name="chevronLeft" size={22} className="icon-directional" />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className={cx("truncate font-semibold leading-tight text-fg", back ? "text-[20px]" : "text-[30px]")}>{title}</h1>
        {sub ? <p className="truncate text-[14px] text-fg/65">{sub}</p> : null}
      </div>
      {right}
    </header>
  );
}

export function Empty({ icon, title, text, children }: { icon: AppIconName; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="glass flex flex-col items-center rounded-[2rem] px-6 py-10 text-center">
      <span className="mist-lime inline-flex h-16 w-16 items-center justify-center rounded-full text-fg">
        <AppIcon name={icon} size={28} />
      </span>
      <h2 className="mt-5 text-[21px] font-semibold text-fg">{title}</h2>
      <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-fg/70">{text}</p>
      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  );
}

/** One visit in a list. While it can still be moved or cancelled, swiping it uncovers a button for each. */
export function VisitRow({ v, show = "person", href, guide = "visit" }: { v: VisitView; show?: "person" | "both"; href?: string; guide?: string }) {
  const t = useT();
  const face = show === "person" && v.staff ? v.staff : v.person;
  const [panel, setPanel] = useState<{ open: "move" | "cancel"; close: () => void } | null>(null);
  const to = href ?? `/connect/visits/${v.id}`;
  const look = "leaf tap flex items-center gap-3.5 p-3.5";
  const inside = (
    <>
      <Avatar who={face} size={50} />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-display text-[16.5px] font-semibold leading-snug text-fg">{show === "both" ? v.person.name : v.title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-fg/65">
          {friendlyTime(v.starts_at, t)}
          {show === "both" ? ` · ${v.staff ? v.staff.first : t("No visitor yet")}` : v.staff ? ` · ${v.staff.first}` : ""}
        </span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <Status status={v.status} late={v.late} />
          {v.payment === "due" ? <span className="inline-flex h-8 items-center rounded-full bg-warn px-3 text-[13px] font-semibold text-warn-fg">{t("To pay")}</span> : null}
        </span>
      </span>
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-well text-fg">
        <AppIcon name="chevronRight" size={18} className="icon-directional" />
      </span>
    </>
  );
  if (!v.change) return <Link href={to} data-guide={guide} className={look}>{inside}</Link>;
  return (
    <>
      <SwipeRow
        href={to}
        guide={guide}
        className={look}
        actions={[
          { label: t("Change time"), icon: "clock", tone: "blue", run: (close) => setPanel({ open: "move", close }) },
          { label: t("Cancel visit"), icon: "close", tone: "red", run: (close) => setPanel({ open: "cancel", close }) },
        ]}
      >
        {inside}
      </SwipeRow>
      {panel ? <ChangeVisit id={v.id} date={dayKey(v.starts_at)} time={clock(v.starts_at)} office={v.change === "office"} name={v.person.first} payment={v.payment} open={panel.open} close={() => { panel.close(); setPanel(null); }} /> : null}
    </>
  );
}

const steps: { status: VisitStatus; label: string }[] = [
  { status: "requested", label: say("Booked") },
  { status: "confirmed", label: say("Confirmed") },
  { status: "on_way", label: say("On the way") },
  { status: "arrived", label: say("Visiting") },
  { status: "finished", label: say("Finished") },
];
const reached = (s: VisitStatus) => Math.max(0, steps.findIndex((x) => x.status === s));

/** Five short bars: how far along a visit is. */
export function StepBars({ status, dark }: { status: VisitStatus; dark?: boolean }) {
  const t = useT();
  const at = reached(status);
  const live = status === "on_way" || status === "arrived";
  return (
    <div role="img" aria-label={t("Step {n} of {total}: {name}", { n: at + 1, total: steps.length, name: t(steps[at].label) })} className="flex gap-1.5">
      {steps.map((s, i) => (
        <span key={s.status} className={cx("h-1.5 flex-1 rounded-full", i === at && live ? "bar-now" : i <= at ? "bg-lime-500" : dark ? "bg-white/30" : "bg-fg/12 dark:bg-fg/25")} />
      ))}
    </div>
  );
}

/** The whole story of a visit, step by step, with the times. */
export function Timeline({ v }: { v: VisitView }) {
  const t = useT();
  const at = reached(v.status);
  const name = v.staff?.first ?? t("Your visitor");
  const { me, first } = v.person;
  const words: Record<string, [string, string]> = {
    requested: [t("Booked"), v.status === "requested" ? t("We’re finding the right visitor") : t("We have your booking")],
    confirmed: [v.staff ? t("{name} is coming", { name }) : t("Visitor confirmed"), friendlyTime(v.starts_at, t)],
    on_way: [t("On the way"), v.status === "on_way" && v.expected ? t("Expected at about {time}", { time: clock(v.expected) }) : v.status === "on_way" && v.eta ? t("About {n} minutes away", { n: v.eta }) : me ? t("{name} set off to see you", { name }) : t("{name} set off to see {person}", { name, person: first })],
    arrived: [me ? t("Here with you") : t("With {name}", { name: first }), v.near ? t("Arrived at the right address") : t("The visit is {time}", { time: minutesLabel(v.minutes, t) })],
    finished: [t("Finished"), v.update ? t("The update is ready to read") : v.status === "finished" ? (v.updateWaiting ? t("The full update is coming soon") : "") : t("You’ll get an update here")],
  };
  return (
    <ol>
      {steps.map((s, i) => {
        const done = i < at || v.status === "finished";
        const nowStep = i === at && v.status !== "finished";
        const time = v.times[s.status];
        return (
          <li key={s.status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 ? <span className={cx("absolute start-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 rounded", i < at ? "bg-lime-500" : "bg-fg/10")} /> : null}
            <span className={cx("relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full", done ? "bg-lime-500 text-navy-900" : nowStep ? "bg-pick text-lime-400" : "bg-fg/[0.07] text-fg/45 dark:text-fg/70")}>
              {done ? <AppIcon name="tick" size={18} /> : nowStep ? <span className="live-dot" /> : <span className="h-2 w-2 rounded-full bg-current" />}
            </span>
            <span className={cx("min-w-0 flex-1 pt-1", !done && !nowStep && "opacity-60 dark:opacity-80")}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-display text-[16.5px] font-semibold text-fg">{words[s.status][0]}</span>
                {time && i <= at && i > 1 ? <span className="text-[14px] tabular-nums text-fg/60">{clock(time)}</span> : null}
              </span>
              <span className="block text-[14.5px] text-fg/65">{words[s.status][1]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  const t = useT();
  return (
    <span className="inline-flex gap-0.5 text-lime-600" role="img" aria-label={t("{n} out of 5 stars", { n: value })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <AppIcon key={n} name="star" size={size} fill={n <= Math.round(value)} className={n <= Math.round(value) ? "" : "opacity-40"} />
      ))}
    </span>
  );
}

/** The white pill with a lime mist inside, for a rating. */
export function RatingPill({ rating, count }: { rating: number | null; count: number }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2.5 rounded-full bg-card p-1 pe-4 text-fg shadow-sm">
      <span className="mist-lime inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[15px] font-bold">
        {rating ? rating.toFixed(1) : t("New")} <AppIcon name="star" size={14} fill />
      </span>
      <span className="text-[13.5px] font-medium">{rating ? count === 1 ? t("from 1 visit") : t("from {n} visits", { n: count }) : t("No ratings yet")}</span>
    </span>
  );
}

export function Fact({ icon, label, children }: { icon: AppIconName; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3.5 py-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-well text-accent">
        <AppIcon name={icon} size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] text-fg/60">{label}</p>
        <div dir="auto" className="whitespace-pre-line break-words text-[15.5px] leading-snug text-fg rtl:text-right">{children}</div>
      </div>
    </div>
  );
}

export function LinkRow({ href, icon, title, sub, right, guide }: { guide?: string; href: string; icon?: AppIconName; title: string; sub?: string; right?: ReactNode }) {
  return (
    <Link href={href} data-guide={guide} className="leaf tap flex min-h-16 items-center gap-3.5 p-3">
      {icon ? (
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent">
          <AppIcon name={icon} size={21} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[16px] font-semibold text-fg">{title}</span>
        {sub ? <span className="block text-[14px] leading-snug text-fg/65">{sub}</span> : null}
      </span>
      {right ?? <AppIcon name="chevronRight" size={19} className="icon-directional text-fg/50" />}
    </Link>
  );
}
