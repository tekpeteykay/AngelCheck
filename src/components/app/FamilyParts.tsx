"use client";

import { useState } from "react";
import { invite, uninvite } from "@/app/connect/actions";
import type { Family, Person } from "@/lib/app/store";
import { AppIcon } from "./AppIcon";
import { ActForm, ActionButton, Btn, Field, Sheet } from "./client";
import { PersonForm } from "./PersonForm";
import { useT } from "../Language";

export function EditPerson({ person, start, next }: { person: Person; start?: boolean; next?: string }) {
  const t = useT();
  const [open, setOpen] = useState(!!start);
  return (
    <>
      <button type="button" data-guide="edit" onClick={() => setOpen(true)} className="glass tap inline-flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-fg"><AppIcon name="pencil" size={18} /> {t("Edit")}</button>
      <Sheet open={open} close={() => setOpen(false)} title={t("Edit details")}><PersonForm person={person} next={next} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}

export function Sharing({ personId, first, list }: { personId: string; first: string; list: Family[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <section className="glass rounded-[1.9rem] p-5">
      <h2 className="text-[18.5px] font-semibold text-fg">{t("Share with family")}</h2>
      <p className="mt-1 text-[15px] leading-snug text-fg/70">{t("Let a brother, sister or friend follow {name}’s visits too. They don’t need to install anything.", { name: first })}</p>
      {list.length ? (
        <ul className="mt-4 space-y-2">
          {list.map((f) => (
            <li key={f.id} className="leaf flex items-center gap-3 p-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pick text-lime-400"><AppIcon name="person" size={19} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[15.5px] font-semibold text-fg">{f.name || f.email}</span><span className="block truncate text-[13.5px] text-fg/60">{f.can_book ? t("Can see and book") : t("Can see visits")}</span></span>
              <ActionButton sm tone="line" run={() => uninvite(f.id)} sure={{ title: t("Stop sharing with {name}?", { name: f.name || f.email }), text: t("They’ll no longer see {name}’s visits.", { name: first }), yes: t("Stop sharing") }}>{t("Remove")}</ActionButton>
            </li>
          ))}
        </ul>
      ) : null}
      <Btn data-guide="share" tone="navy" sm icon="plus" className="mt-4" onClick={() => setOpen(true)}>{t("Invite someone")}</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={t("Invite someone")}>
        <ActForm action={(f) => invite(personId, f)} submit={t("Send invite")} onDone={() => setOpen(false)}>
          <div className="space-y-5">
            <Field name="name" label={t("Their name")} autoComplete="off" placeholder={t("James (brother)")} />
            <Field name="email" label={t("Their email")} type="email" dir="ltr" inputMode="email" autoCapitalize="none" autoComplete="off" />
            <label className="flex cursor-pointer items-center gap-3.5 rounded-[1.4rem] bg-card p-4 text-[15px] leading-snug text-fg"><input type="checkbox" name="can_book" className="h-6 w-6 shrink-0 accent-accent" /> {t("Let them book and change visits too")}</label>
            <p className="px-1 text-[14px] leading-snug text-fg/65">{t("They’ll see visits, updates and messages. Please check {name} is happy with this.", { name: first })}</p>
          </div>
        </ActForm>
      </Sheet>
    </section>
  );
}
