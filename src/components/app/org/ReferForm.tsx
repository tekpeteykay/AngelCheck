"use client";

import { useState, type ReactNode } from "react";
import { referSomeone } from "@/app/connect/org-actions";
import { askedHow, groups, wishes } from "@/lib/app/org-words";
import { cx } from "../../ui";
import { ActForm, Chips, Field, FormChips } from "../client";
import { PhoneBox } from "../PhoneBox";
import { PostcodeBox } from "../PostcodeBox";

const chips = (list: string[]) => list.map((x) => ({ value: x, label: x }));
const Ask = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => <div role="group" aria-label={label}><p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{label}</p>{children}{hint ? <p className="mt-2 px-1 text-[13.5px] leading-snug text-fg/65">{hint}</p> : null}</div>;
const Part = ({ title, children, guide }: { title: string; children: ReactNode; guide?: string }) => <section data-guide={guide} className="glass space-y-5 rounded-[1.9rem] p-5"><h2 className="text-[20px] font-semibold text-fg">{title}</h2>{children}</section>;

/** An organisation tells us about someone, and what that person agreed to. */
export function ReferForm({ by, today, mustShare, wellbeing }: { by: string; today: string; mustShare: boolean; wellbeing: boolean }) {
  const [postcode, setPostcode] = useState("");
  const [town, setTown] = useState("");
  const [who, setWho] = useState(["person"]);
  const [share, setShare] = useState<string[]>([]);
  const [feel, setFeel] = useState<string[]>([]);
  return (
    <ActForm action={referSomeone} submit="Send referral" liquid>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Part title="About them">
            <Field name="name" label="Full name" autoComplete="off" />
            <PostcodeBox value={postcode} onChange={setPostcode} onTown={setTown} />
            <input type="hidden" name="postcode" value={postcode} />
            <Field name="address_line" label="House number and street" autoComplete="off" />
            <Field name="town" label="Town" autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} />
            <PhoneBox name="phone" label="Their phone (optional)" autoComplete="off" />
            <Field name="own_ref" label="Your reference (optional)" autoComplete="off" hint="It shows on your reports and bills." />
          </Part>
          <Part title="Someone close to them">
            <Field name="contact_name" label="Name and who they are (optional)" placeholder="Ruth, daughter" autoComplete="off" />
            <PhoneBox name="contact_phone" label="Their phone (optional)" autoComplete="off" hint="We call them if something is wrong at a visit." />
          </Part>
        </div>
        <div className="space-y-4">
          <Part title="What would help">
            <Ask label="What describes them best?"><FormChips name="group" options={chips(groups)} initial={[]} /></Ask>
            <Ask label="How often would they like a visit?"><FormChips name="wish" options={chips(wishes)} initial={[]} /></Ask>
            <Field area name="reason" label="Why would visits help?" maxLength={800} />
            <Field area name="needs" label="Anything our visitor should know? (optional)" maxLength={600} placeholder="Hard of hearing, uses a frame, has a dog…" />
          </Part>
          <Part title="What they agreed to" guide="agree">
            <Ask label="Who gave the answer?"><Chips name="by" options={[{ value: "person", label: "They did" }, { value: "other", label: "Someone who can decide for them" }]} value={who} onChange={setWho} /></Ask>
            {who[0] === "other" ? <Field name="other" label="Who decided, and how they’re allowed to" placeholder="Ruth, who has power of attorney" autoComplete="off" /> : null}
            <Field name="asked_by" label="Who asked them?" defaultValue={by} autoComplete="off" />
            <Ask label="How?"><FormChips name="how" options={chips(askedHow)} initial={[]} /></Ask>
            <Field name="asked_on" type="date" label="When?" defaultValue={today} max={today} />
            <Ask label="Are they happy for you to see their visits?" hint={share[0] === "no" ? (mustShare ? "Under your agreement with us, people need to say yes to this. Please call us to talk about them." : "They won’t be named. Their visits only count in your totals and bill.") : "You’d see when each visit was and whether it happened. Never private notes, photos or messages."}>
              <Chips name="share" options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} value={share} onChange={setShare} />
            </Ask>
            {wellbeing && share[0] === "yes" ? <Ask label="And how they felt each time?" hint="A simple note such as “Happy and well”."><Chips name="wellbeing" options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} value={feel} onChange={setFeel} /></Ask> : null}
            <label className={cx("flex cursor-pointer items-start gap-3.5 rounded-[1.5rem] bg-card p-4 text-[16px] leading-snug text-fg")}>
              <input type="checkbox" name="agreed" className="mt-0.5 h-6 w-6 shrink-0 accent-accent" />
              They’ve agreed to have visits from AngelCheck, and know they can stop or change their mind at any time.
            </label>
          </Part>
        </div>
      </div>
    </ActForm>
  );
}
