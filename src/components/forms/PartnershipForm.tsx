"use client";

import { cx } from "../ui";
import { Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";

const orgTypes = [
  "Local authority",
  "Housing association",
  "University",
  "International student agency",
  "Charity",
  "Retirement community",
  "Employer",
  "Private healthcare organisation",
  "Other",
];

export function PartnershipForm({ dark = true }: { dark?: boolean }) {
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/partnership");
  if (state.status === "done") return <Success state={state} onReset={reset} dark={dark} />;
  const f = cx("field", dark && "field-dark");
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} className="relative space-y-5">
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" name="full_name" required error={errors.full_name} dark={dark}>
          <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className={f} />
        </Field>
        <Field label="Work email" name="email" required error={errors.email} dark={dark}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className={f} />
        </Field>
        <Field label="Organisation" name="organisation" required error={errors.organisation} dark={dark}>
          <input id="organisation" name="organisation" autoComplete="organization" aria-invalid={!!errors.organisation} className={f} />
        </Field>
        <Field label="Your role" name="role" dark={dark}>
          <input id="role" name="role" autoComplete="organization-title" className={f} />
        </Field>
        <Field label="Organisation type" name="org_type" required dark={dark}>
          <select id="org_type" name="org_type" defaultValue={orgTypes[0]} className={f}>
            {orgTypes.map((o) => <option key={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Telephone" name="phone" error={errors.phone} dark={dark}>
          <PhoneInput error={errors.phone} dark={dark} />
        </Field>
        <Field label="Area(s) you serve" name="service_area" dark={dark} className="sm:col-span-2">
          <input id="service_area" name="service_area" placeholder="e.g. Sandwell, Walsall" className={f} />
        </Field>
        <Field label="What would you like to discuss?" name="message" required error={errors.message} hint="Pilots, commissioned services, referral partnerships or longer-term contracts" dark={dark} className="sm:col-span-2">
          <textarea id="message" name="message" rows={4} aria-invalid={!!errors.message} className={cx(f, "resize-y")} />
        </Field>
      </div>
      <PrivacyCheck error={errors.privacy} dark={dark} />
      <FormStatus state={state} dark={dark} />
      <SubmitButton state={state} tone={dark ? "lime" : "navy"}>Discuss a Partnership</SubmitButton>
    </form>
  );
}
