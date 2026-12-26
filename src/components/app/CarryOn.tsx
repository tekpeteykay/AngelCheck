"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { clearDraft, readDraft } from "../forms/draft";
import { firstWord } from "../forms/useTalk";
import { AppIcon } from "./AppIcon";
import { useT } from "../Language";

const changed = new Set<() => void>();
const listen = (f: () => void) => {
  changed.add(f);
  return () => { changed.delete(f); };
};

/** A booking that has since been paid or cancelled is no longer half done. */
function halfBooked(id: string, unpaid: string[]) {
  const d = readDraft(id);
  if (!d) return false;
  try {
    const token = JSON.parse(d.values.all).unpaid?.token;
    return !token || unpaid.includes(token);
  } catch {
    return false;
  }
}

/** On the home screen when something was left half done. */
export function CarryOn({ userId, unpaid }: { userId: string; unpaid: string[] }) {
  const t = useT();
  const person = `app-person:${userId}`;
  const booking = `app-book:${userId}`;
  const left = useSyncExternalStore(
    listen,
    () => {
      const p = readDraft(person);
      if (p) return `p${firstWord(p.values.name)}`;
      return halfBooked(booking, unpaid) ? "b" : "";
    },
    () => "",
  );
  if (!left) return null;
  const adding = left[0] === "p";
  const name = left.slice(1);
  return (
    <div className="cx-beckon rounded-[1.6rem]">
      <div className="glass cx-sweep relative flex items-center gap-1 rounded-[inherit] p-2">
        <Link href={adding ? "/connect/family/new?next=book" : "/connect/book"} className="tap flex min-w-0 flex-1 items-center gap-3.5 p-2">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><AppIcon name="pencil" size={20} /></span>
          <span className="min-w-0"><span className="block font-display text-[16.5px] font-semibold text-fg">{t("Carry on where you left off")}</span><span className="block truncate text-[14.5px] text-fg/65">{adding ? (name ? t("Adding {name}", { name }) : t("Adding someone")) : t("Booking a visit")}</span></span>
        </Link>
        <button type="button" aria-label={t("Forget this")} onClick={() => { clearDraft(adding ? person : booking); changed.forEach((f) => f()); }} className="tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg/60"><AppIcon name="close" size={18} /></button>
      </div>
    </div>
  );
}
