"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { clearDraft, readDraft } from "../forms/draft";
import { firstWord } from "../forms/useTalk";
import { AppIcon } from "./AppIcon";

const changed = new Set<() => void>();
const listen = (f: () => void) => {
  changed.add(f);
  return () => { changed.delete(f); };
};

/** On the home screen when something was left half done. */
export function CarryOn({ userId }: { userId: string }) {
  const person = `app-person:${userId}`;
  const booking = `app-book:${userId}`;
  const left = useSyncExternalStore(
    listen,
    () => {
      const p = readDraft(person);
      if (p) return `p${firstWord(p.values.name)}`;
      return readDraft(booking) ? "b" : "";
    },
    () => "",
  );
  if (!left) return null;
  const adding = left[0] === "p";
  const name = left.slice(1);
  return (
    <div className="glass flex items-center gap-1 rounded-[1.6rem] p-2">
      <Link href={adding ? "/connect/family/new?next=book" : "/connect/book"} className="tap flex min-w-0 flex-1 items-center gap-3.5 p-2">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-900"><AppIcon name="pencil" size={20} /></span>
        <span className="min-w-0"><span className="block font-display text-[16.5px] font-semibold text-navy-900">Carry on where you left off</span><span className="block truncate text-[14.5px] text-navy-900/65">{adding ? (name ? `Adding ${name}` : "Adding someone") : "Booking a visit"}</span></span>
      </Link>
      <button type="button" aria-label="Forget this" onClick={() => { clearDraft(adding ? person : booking); changed.forEach((f) => f()); }} className="tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy-900/60"><AppIcon name="close" size={18} /></button>
    </div>
  );
}
