"use client";

import { useState } from "react";
import { saveVisitor } from "@/app/connect/actions";
import type { Profile } from "@/lib/app/store";
import { dayName } from "@/lib/app/time";
import { extraChecks } from "@/lib/app/words";
import { AppIcon } from "./AppIcon";
import { ActForm, Field, FormChips, Sheet } from "./client";
import { PhoneBox } from "./PhoneBox";
import { useT } from "../Language";

export function VisitorForm({ user, office, onDone }: { user?: { id: string; name: string; phone: string; profile: Profile }; office: boolean; onDone?: () => void }) {
  const t = useT();
  const p = user?.profile ?? {};
  return (
    <ActForm action={saveVisitor} submit={user ? t("Save") : "Add and send invite"} liquid={!user} onDone={onDone}>
      {user ? <input type="hidden" name="id" value={user.id} /> : null}
      <div className="space-y-5">
        {office ? (
          <>
            <Field name="name" label="Full name" autoComplete="off" defaultValue={user?.name} />
            {!user ? <Field name="email" label="Email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" hint="They’ll use this to sign in." /> : null}
            <PhoneBox label="Phone" autoComplete="off" value={user?.phone} />
          </>
        ) : null}
        <Field name="about" label={office ? "About them" : t("About you")} area maxLength={500} placeholder={t("I love a good story and a strong cup of tea…")} defaultValue={p.about} hint={t("Families read this.")} />
        <Field name="interests" label={t("Enjoys")} placeholder={t("Baking, crosswords, gardening")} defaultValue={p.interests?.join(", ")} hint={t("Put a comma between each one.")} />
        <Field name="languages" label={t("Speaks")} placeholder={t("English, Punjabi")} defaultValue={p.languages?.join(", ")} />
        <div><p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{t("Usually works")}</p><FormChips many name="days" options={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: String(d), label: dayName(d, t, true) }))} initial={(p.days ?? []).map(String)} /></div>
        {office ? <div><p className="mb-1 px-1 text-[14.5px] font-semibold text-fg">Extra training</p><p className="mb-2.5 px-1 text-[14px] text-fg/65">Families see this, so only tick what you’ve seen proof of.</p><FormChips many name="checks" options={extraChecks.map((c) => ({ value: c, label: c }))} initial={p.checks ?? []} /></div> : null}
      </div>
    </ActForm>
  );
}

export function EditVisitor(props: { user: { id: string; name: string; phone: string; profile: Profile }; office: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-guide="edit" onClick={() => setOpen(true)} className="glass tap inline-flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-fg"><AppIcon name="pencil" size={18} /> {t("Edit")}</button>
      <Sheet open={open} close={() => setOpen(false)} title={t("Edit profile")}><VisitorForm {...props} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}
