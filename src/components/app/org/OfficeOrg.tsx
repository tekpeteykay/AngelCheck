"use client";

import { useState, useTransition } from "react";
import { acceptReferral, billPaid, declineReferral, endReferral, eraseReferral, inviteToOrg, lookAsOrg, planVisits, removeFromOrg, saveOrg, switchOrg } from "@/app/connect/org-actions";
import { billings, fundings, orgKinds, sharingRules, visitLengths } from "@/lib/app/org-words";
import type { Org } from "@/lib/app/store";
import { cx } from "../../ui";
import { AppIcon } from "../AppIcon";
import { ActForm, ActionButton, Btn, Chips, Field, FormChips, Sheet, useAct } from "../client";
import { PhoneBox } from "../PhoneBox";
import { TimePicker } from "../TimePicker";
import { WhyButton } from "./OrgParts";

// The office's side of organisations. Only ever in English.

/** Opens an organisation's own screens, as they see them. `demo` is a made-up one, for showing to people. */
export function LookButton({ which, row }: { which: string; row?: boolean }) {
  const [busy, start] = useTransition();
  const go = () => start(() => lookAsOrg(which));
  if (!row) return <Btn sm tone="line" busy={busy} onClick={go}>See what they see</Btn>;
  return (
    <button type="button" data-guide="demo" onClick={go} disabled={busy} className="leaf tap flex min-h-16 w-full items-center gap-3.5 p-3 text-start">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name="play" size={21} /></span>
      <span className="flex-1"><span className="block font-display text-[16px] font-semibold text-fg">Organisation demo</span><span className="block text-[14px] leading-snug text-fg/65">{busy ? "Opening…" : "Show an organisation what they’d see, with made-up people"}</span></span>
      <AppIcon name="chevronRight" size={19} className="text-fg/50" />
    </button>
  );
}

export function NewOrg() {
  return <ActForm action={saveOrg} submit="Next" liquid><div className="space-y-5"><Field name="name" label="Name" autoComplete="off" /><div role="group" aria-label="Kind"><p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">What kind is it?</p><FormChips name="kind" options={orgKinds} initial={[]} /></div></div></ActForm>;
}

const yesNo = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
const Ask = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => <div role="group" aria-label={label}><p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{label}</p>{children}{hint ? <p className="mt-2 px-1 text-[13.5px] leading-snug text-fg/65">{hint}</p> : null}</div>;

export function OrgSettingsForm({ org }: { org: Org }) {
  const s = org.settings;
  const [open, setOpen] = useState(false);
  const [billing, setBilling] = useState<string[]>([s.billing]);
  const [rule, setRule] = useState<string[]>([s.without_sharing]);
  return (
    <>
      <Btn sm onClick={() => setOpen(true)}>Change settings</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="Settings">
        <ActForm action={saveOrg} submit="Save" onDone={() => setOpen(false)}>
          <input type="hidden" name="id" value={org.id} />
          <div className="space-y-6">
            <Field name="name" label="Name" defaultValue={org.name} autoComplete="off" />
            <Ask label="Kind"><FormChips name="kind" options={orgKinds} initial={[org.kind]} /></Ask>
            <Ask label="How often do they pay?"><Chips name="billing" options={billings.map((b) => ({ value: b.value, label: b.label }))} value={billing} onChange={setBilling} /></Ask>
            {billing[0] !== "month" ? <Field name="billing_from" type="date" label="First day of their first bill" defaultValue={s.billing_from} /> : null}
            <Ask label="Price for each visit, in pounds" hint="Leave one empty if it isn’t agreed yet. A new price is used for visits booked from now on, and for any that had none.">
              <div className="grid grid-cols-2 gap-3">{visitLengths.map((m) => <label key={m} className="text-[14.5px] text-fg"><span className="mb-1 block px-1">{m} minutes</span><input name={`rate${m}`} inputMode="decimal" defaultValue={s.rates[m] !== undefined ? (s.rates[m] / 100).toFixed(2) : ""} placeholder="0.00" className="field" /></label>)}</div>
            </Ask>
            <Ask label="Do they pay when nobody answers the door?"><FormChips name="charge_no_answer" options={yesNo} initial={[s.charge_no_answer ? "yes" : "no"]} /></Ask>
            <Field name="po" label="Their order number (optional)" defaultValue={s.po} autoComplete="off" />
            <Ask label="Where does the money come from?" hint="Only the office sees this."><FormChips name="funding" options={fundings} initial={[s.funding]} /></Ask>
            <Ask label="Can someone who won’t share their visits still have them?" hint={sharingRules.find((r) => r.value === rule[0])?.text}><Chips name="without_sharing" options={sharingRules.map((r) => ({ value: r.value, label: r.label }))} value={rule} onChange={(v) => setRule(v)} /></Ask>
            <Ask label="Can they see how people felt?" hint="Only ever for people who agreed to it."><FormChips name="wellbeing" options={yesNo} initial={[s.wellbeing ? "yes" : "no"]} /></Ask>
            <Ask label="Tell them each month when their report is ready?" hint="On the 1st, everyone who can sign in gets a message and an email with a link. The report itself stays in the app, because it can name people."><FormChips name="tell_report" options={yesNo} initial={[s.tell_report ? "yes" : "no"]} /></Ask>
            <Ask label="Tell them when a bill is ready?" hint="Sent 2 days after its last day. If a visit has no price or was never closed, we ask you first."><FormChips name="tell_bill" options={yesNo} initial={[s.tell_bill ? "yes" : "no"]} /></Ask>
            <Field name="contact_name" label="Who to call if we’re worried about someone" defaultValue={s.contact_name} autoComplete="off" />
            <PhoneBox name="contact_phone" label="Their phone" value={s.contact_phone} autoComplete="off" />
          </div>
        </ActForm>
      </Sheet>
    </>
  );
}

export function OrgTeam({ orgId, team }: { orgId: string; team: { id: string; name: string; email: string; seen: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="tray space-y-2">
      {team.map((u) => (
        <div key={u.id} className="leaf flex items-center gap-3 p-3.5">
          <span className="min-w-0 flex-1"><span className="block truncate font-display text-[16.5px] font-semibold text-fg">{u.name}</span><span className="block truncate text-[14px] text-fg/65">{u.email}</span><span className="block text-[14px] text-fg/65">{u.seen}</span></span>
          <ActionButton sm tone="line" run={() => removeFromOrg(u.id)} sure={{ title: `Remove ${u.name}?`, text: "They’ll be signed out straight away. The people they referred stay.", yes: "Remove" }}>Remove</ActionButton>
        </div>
      ))}
      <Btn tone="line" icon="plus" className="w-full" data-guide="invite" onClick={() => setOpen(true)}>Invite someone</Btn>
      <Sheet open={open} close={() => setOpen(false)} title="Invite someone">
        <ActForm action={(f) => inviteToOrg(orgId, f)} submit="Send invite" onDone={() => setOpen(false)}>
          <div className="space-y-5"><Field name="name" label="Their name" autoComplete="off" /><Field name="email" label="Work email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" hint="We’ll email them how to sign in. They only ever see their own organisation." /></div>
        </ActForm>
      </Sheet>
    </div>
  );
}

export const OrgAccess = ({ id, active }: { id: string; active: boolean }) => active
  ? <ActionButton tone="line" className="w-full !text-danger" run={() => switchOrg(id, false)} sure={{ title: "Switch off their access?", text: "Nobody there can open the app until you switch it back on. Visits already booked carry on.", yes: "Switch off" }}>Switch off their access</ActionButton>
  : <ActionButton className="w-full" run={() => switchOrg(id, true)}>Switch their access back on</ActionButton>;

export const PaidButton = ({ org, from, paid }: { org: string; from: string; paid: boolean }) => paid
  ? <ActionButton sm tone="light" run={() => billPaid(org, from, false)} sure={{ title: "Mark as not paid?", text: "The bill goes back to being worked out from the visits.", yes: "Mark as not paid" }}>Mark as not paid</ActionButton>
  : <ActionButton sm tone="lime" icon="tick" run={() => billPaid(org, from, true)} sure={{ title: "Has the money arrived?", text: "This keeps the total as it is now, so later changes don’t alter a paid bill.", yes: "Yes, it’s paid" }}>Mark as paid</ActionButton>;

// ---------- one referral ----------
export function AnswerReferral({ id, first, quiet }: { id: string; first: string; quiet: string }) {
  return (
    <section data-guide="answer" className="mist-navy rounded-[1.9rem] p-5">
      <h2 className="text-[20px] font-semibold">Can we visit {first}?</h2>
      <p className="mb-4 mt-1 text-[15.5px] leading-snug text-white/85">{quiet || "Saying yes adds them to the people we visit. Then you plan their visits. The organisation gets an email either way."}</p>
      <div className="flex flex-wrap gap-2.5">
        <ActionButton tone="lime" icon="tick" run={() => acceptReferral(id)}>Yes, we can</ActionButton>
        <WhyButton sm={false} tone="navy" label="Not this time" title="Why can’t we visit?" text="The organisation sees what you write here, so please be kind and clear." yes="Send" run={(why) => declineReferral(id, why)} />
      </div>
    </section>
  );
}

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => ({ value: String(i + 1), label }));
export function PlanVisits({ id, first, tomorrow, priced }: { id: string; first: string; tomorrow: string; priced: number[] }) {
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(tomorrow);
  const [on, setOn] = useState<string[]>([]);
  const [time, setTime] = useState("10:00");
  const [long, setLong] = useState(["60"]);
  const [every, setEvery] = useState(["1"]);
  const [times, setTimes] = useState("12");
  return (
    <>
      <Btn icon="calendarHeart" className="w-full" data-guide="plan" onClick={() => setOpen(true)}>Plan their visits</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={`Plan ${first}’s visits`}>
        <div className="space-y-6">
          <Ask label="Which days?"><Chips many options={days} value={on} onChange={setOn} /></Ask>
          <Ask label="What time?"><TimePicker value={time} onChange={setTime} /></Ask>
          <Ask label="How long?" hint={priced.includes(Number(long[0])) ? undefined : "No price is set for this length yet. You can add it on the organisation’s page."}><Chips options={visitLengths.map((m) => ({ value: String(m), label: `${m} minutes` }))} value={long} onChange={setLong} /></Ask>
          <Ask label="How often?"><Chips options={[{ value: "1", label: "Every week" }, { value: "2", label: "Every 2 weeks" }, { value: "4", label: "Every 4 weeks" }]} value={every} onChange={setEvery} /></Ask>
          <div className="grid grid-cols-2 gap-3">
            <Field name="plan-from" type="date" label="Starting from" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Field name="plan-times" type="number" min={1} max={60} inputMode="numeric" label="How many visits?" value={times} onChange={(e) => setTimes(e.target.value)} />
          </div>
        </div>
        <Btn className="mt-6 w-full" busy={busy} onClick={() => act(() => planVisits(id, { from, days: on.map(Number), time, minutes: Number(long[0]), every: Number(every[0]), times: Number(times) }), () => setOpen(false))}>Add to the diary</Btn>
      </Sheet>
    </>
  );
}

export const EndReferral = ({ id, first }: { id: string; first: string }) => <WhyButton sm={false} danger label="End this referral" title={`End ${first}’s referral?`} text="Please cancel their upcoming visits first. The organisation sees what you write here. Past visits stay on their reports and bills." yes="End the referral" run={(why) => endReferral(id, why)} />;
export const EraseReferral = ({ id }: { id: string }) => <ActionButton tone="line" className={cx("w-full !text-danger")} run={() => eraseReferral(id)} sure={{ title: "Delete their details for good?", text: "Their details, visits, messages and photos will be deleted, and can’t be brought back. Reports and unpaid bills they were on will get smaller, so download any you still need first.", yes: "Delete for good" }}>Delete their details</ActionButton>;
