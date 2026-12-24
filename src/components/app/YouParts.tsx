"use client";

import { useState } from "react";
import { saveMe, savePrefs, setCheckUpdates } from "@/app/connect/actions";
import { AppIcon, type AppIconName } from "./AppIcon";
import { ActForm, Btn, Field, Sheet, Switch, useAct } from "./client";
import { StepsFor } from "./Install";
import { useInstall } from "./useInstall";

export function EditMe({ name, phone }: { name: string; phone: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="glass-chip tap mt-3 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14.5px] font-semibold"><AppIcon name="pencil" size={16} /> Edit</button>
      <Sheet open={open} close={() => setOpen(false)} title="Your details">
        <ActForm action={saveMe} submit="Save" onDone={() => setOpen(false)}>
          <div className="space-y-5"><Field name="name" label="Your name" autoComplete="name" defaultValue={name} /><Field name="phone" label="Phone number" type="tel" autoComplete="tel" defaultValue={phone} /></div>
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
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist text-navy-800"><AppIcon name={icon} size={21} /></span>
      <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-semibold text-navy-900">{title}</span><span className="block text-[14px] leading-snug text-navy-900/65">{sub}</span></span>
      <Switch on={now} label={title} onChange={(v) => { setNow(v); act(async () => { const r = await change(v); if (!r.ok) setNow(!v); return r; }); }} />
    </div>
  );
}
export const EmailSwitch = ({ on, office }: { on: boolean; office: boolean }) =>
  office ? null : <SwitchRow icon="mail" title="Email updates" sub="Confirmed, changed and finished visits" on={on} change={(v) => savePrefs({ email: v })} />;
export const CheckSwitch = ({ on }: { on: boolean }) => <SwitchRow icon="shieldLeaf" title="Check updates first" sub="The office reads each visit update before the family sees it" on={on} change={setCheckUpdates} />;

export function InstallRow() {
  const { ready, done, isApp, phone, install } = useInstall();
  const [open, setOpen] = useState(false);
  if (isApp || done) return null;
  return (
    <div className="leaf flex min-h-16 items-center gap-3.5 p-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist text-navy-800"><AppIcon name="download" size={21} /></span>
      <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-semibold text-navy-900">Add to your phone</span><span className="block text-[14px] text-navy-900/65">Open AngelCheck like any other app</span></span>
      <Btn sm onClick={() => (ready ? void install() : setOpen(true))}>Add</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="Three quick steps"><StepsFor phone={phone} /></Sheet>
    </div>
  );
}
