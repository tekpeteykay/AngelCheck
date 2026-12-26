"use client";

import { useState } from "react";
import { saveMe, savePrefs, setCheckUpdates } from "@/app/connect/actions";
import { AppIcon, type AppIconName } from "./AppIcon";
import { ActForm, Btn, Field, Sheet, Switch, useAct } from "./client";
import { StepsFor } from "./Install";
import { PhoneBox } from "./PhoneBox";
import { useInstall } from "./useInstall";
import { useT } from "../Language";

export function EditMe({ name, phone }: { name: string; phone: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-guide="me" onClick={() => setOpen(true)} className="glass-chip tap mt-3 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14.5px] font-semibold"><AppIcon name="pencil" size={16} /> {t("Edit")}</button>
      <Sheet open={open} close={() => setOpen(false)} title={t("Your details")}>
        <ActForm action={saveMe} submit={t("Save")} onDone={() => setOpen(false)}>
          <div className="space-y-5"><Field name="name" label={t("Your name")} autoComplete="name" defaultValue={name} /><PhoneBox label={t("Phone number")} value={phone} /></div>
        </ActForm>
      </Sheet>
    </>
  );
}

function SwitchRow({ icon, title, sub, on, change }: { icon: AppIconName; title: string; sub: string; on: boolean; change: (on: boolean) => ReturnType<typeof savePrefs> }) {
  const [now, setNow] = useState(on);
  const { act } = useAct();
  return (
    <div className="leaf flex min-h-16 items-center gap-3.5 p-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name={icon} size={21} /></span>
      <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-semibold text-fg">{title}</span><span className="block text-[14px] leading-snug text-fg/65">{sub}</span></span>
      <Switch on={now} label={title} onChange={(v) => { setNow(v); act(async () => { const r = await change(v); if (!r.ok) setNow(!v); return r; }); }} />
    </div>
  );
}
export function EmailSwitch({ on }: { on: boolean }) {
  const t = useT();
  return <SwitchRow icon="mail" title={t("Email updates")} sub={t("Confirmed, changed and finished visits")} on={on} change={(v) => savePrefs({ email: v })} />;
}
export const CheckSwitch = ({ on }: { on: boolean }) => <SwitchRow icon="shieldLeaf" title="Check updates first" sub="The office reads each visit update before the family sees it" on={on} change={setCheckUpdates} />;

export function InstallRow() {
  const t = useT();
  const { ready, done, isApp, phone, install } = useInstall();
  const [open, setOpen] = useState(false);
  // A computer that can’t install it with one click has nothing to offer here.
  const computer = phone === "computer";
  if (isApp || done || (computer && !ready)) return null;
  return (
    <div className="leaf flex min-h-16 items-center gap-3.5 p-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="download" size={21} /></span>
      <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-semibold text-fg">{computer ? "Add to your computer" : t("Add to your phone")}</span><span className="block text-[14px] text-fg/65">{t("Open AngelCheck like any other app")}</span></span>
      <Btn sm onClick={() => (ready ? void install() : setOpen(true))}>{t("Add")}</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={t("Three quick steps")}><StepsFor phone={phone} /></Sheet>
    </div>
  );
}
