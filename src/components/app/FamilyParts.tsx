"use client";

import { useState } from "react";
import { invite, uninvite } from "@/app/connect/actions";
import type { Family, Person } from "@/lib/app/store";
import { AppIcon } from "./AppIcon";
import { ActForm, ActionButton, Btn, Field, Sheet } from "./client";
import { PersonForm } from "./PersonForm";

export function EditPerson({ person, start, next }: { person: Person; start?: boolean; next?: string }) {
  const [open, setOpen] = useState(!!start);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="glass tap inline-flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-navy-900"><AppIcon name="pencil" size={18} /> Edit</button>
      <Sheet open={open} close={() => setOpen(false)} title="Edit details"><PersonForm person={person} next={next} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}

export function Sharing({ personId, first, list }: { personId: string; first: string; list: Family[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="glass rounded-[1.9rem] p-5">
      <h2 className="text-[18.5px] font-semibold text-navy-900">Share with family</h2>
      <p className="mt-1 text-[15px] leading-snug text-navy-900/70">Let a brother, sister or friend follow {first}’s visits too. They don’t need to install anything.</p>
      {list.length ? (
        <ul className="mt-4 space-y-2">
          {list.map((f) => (
            <li key={f.id} className="leaf flex items-center gap-3 p-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-800 text-lime-400"><AppIcon name="person" size={19} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[15.5px] font-semibold text-navy-900">{f.name || f.email}</span><span className="block truncate text-[13.5px] text-navy-900/60">{f.can_book ? "Can see and book" : "Can see visits"}</span></span>
              <ActionButton sm tone="line" run={() => uninvite(f.id)} sure={{ title: `Stop sharing with ${f.name || f.email}?`, text: `They’ll no longer see ${first}’s visits.`, yes: "Stop sharing" }}>Remove</ActionButton>
            </li>
          ))}
        </ul>
      ) : null}
      <Btn tone="navy" sm icon="plus" className="mt-4" onClick={() => setOpen(true)}>Invite someone</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="Invite someone">
        <ActForm action={(f) => invite(personId, f)} submit="Send invite" onDone={() => setOpen(false)}>
          <div className="space-y-5">
            <Field name="name" label="Their name" autoComplete="off" placeholder="James (brother)" />
            <Field name="email" label="Their email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" />
            <label className="flex cursor-pointer items-center gap-3.5 rounded-[1.4rem] bg-white p-4 text-[15px] leading-snug text-navy-900"><input type="checkbox" name="can_book" className="h-6 w-6 shrink-0 accent-[#0c1f5b]" /> Let them book and change visits too</label>
            <p className="px-1 text-[14px] leading-snug text-navy-900/65">They’ll see visits, updates and messages. Please check {first} is happy with this.</p>
          </div>
        </ActForm>
      </Sheet>
    </section>
  );
}
