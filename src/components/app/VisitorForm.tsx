"use client";

import { useState } from "react";
import { saveVisitor } from "@/app/connect/actions";
import type { Profile } from "@/lib/app/store";
import { dayNames } from "@/lib/app/time";
import { extraChecks } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { ActForm, Field, FormChips, Sheet } from "./client";

export function VisitorForm({ user, office, onDone }: { user?: { id: string; name: string; phone: string; profile: Profile }; office: boolean; onDone?: () => void }) {
  const p = user?.profile ?? {};
  return (
    <ActForm action={saveVisitor} submit={user ? "Save" : "Add and send invite"} liquid={!user} onDone={onDone}>
      {user ? <input type="hidden" name="id" value={user.id} /> : null}
      <div className="space-y-5">
        {office ? (
          <>
            <Field name="name" label="Full name" autoComplete="off" defaultValue={user?.name} />
            {!user ? <Field name="email" label="Email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" hint="They’ll use this to sign in." /> : null}
            <Field name="phone" label="Phone" type="tel" autoComplete="off" defaultValue={user?.phone} />
          </>
        ) : null}
        <Field name="about" label={office ? "About them" : "About you"} area maxLength={500} placeholder="I love a good story and a strong cup of tea…" defaultValue={p.about} hint="Families read this." />
        <Field name="interests" label="Enjoys" placeholder="Baking, crosswords, gardening" defaultValue={p.interests?.join(", ")} hint="Put a comma between each one." />
        <Field name="languages" label="Speaks" placeholder="English, Punjabi" defaultValue={p.languages?.join(", ")} />
        <div><p className="mb-2 px-1 text-[14.5px] font-semibold text-navy-900">Usually works</p><FormChips many name="days" options={dayNames.map((d, i) => ({ value: String(i + 1), label: d.slice(0, 3) }))} initial={(p.days ?? []).map(String)} /></div>
        {office ? <div><p className="mb-1 px-1 text-[14.5px] font-semibold text-navy-900">Extra training</p><p className="mb-2.5 px-1 text-[14px] text-navy-900/65">Families see this, so only tick what you’ve seen proof of.</p><FormChips many name="checks" options={extraChecks.map((c) => ({ value: c, label: c }))} initial={p.checks ?? []} /></div> : null}
      </div>
    </ActForm>
  );
}

export function EditVisitor(props: { user: { id: string; name: string; phone: string; profile: Profile }; office: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="glass tap inline-flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-navy-900"><AppIcon name="pencil" size={18} /> Edit</button>
      <Sheet open={open} close={() => setOpen(false)} title="Edit profile"><VisitorForm {...props} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}
