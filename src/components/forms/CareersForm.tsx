"use client";

import { Check, Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";

export function CareersForm() {
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/career");
  if (state.status === "done") return <Success state={state} onReset={reset} />;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} className="relative space-y-5">
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="full_name" required error={errors.full_name}>
          <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className="field" />
        </Field>
        <Field label="Email" name="email" required error={errors.email}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className="field" />
        </Field>
        <Field label="Telephone" name="phone" error={errors.phone}>
          <PhoneInput error={errors.phone} />
        </Field>
        <Field label="Where are you based?" name="service_area" required error={errors.service_area} hint="Town or postcode district">
          <input id="service_area" name="service_area" aria-invalid={!!errors.service_area} className="field" />
        </Field>
        <Field label="Availability" name="availability">
          <select id="availability" name="availability" defaultValue="Flexible" className="field">
            <option>Full time</option>
            <option>Part time</option>
            <option>Weekdays only</option>
            <option>Weekends only</option>
            <option>Flexible</option>
          </select>
        </Field>
        <Field label="Relevant experience" name="experience">
          <select id="experience" name="experience" defaultValue="Some experience" className="field">
            <option>No formal experience yet</option>
            <option>Some experience</option>
            <option>1–3 years</option>
            <option>3+ years</option>
          </select>
        </Field>
        <Field label="Driving" name="driver" className="sm:col-span-2">
          <select id="driver" name="driver" defaultValue="Full UK licence and car" className="field">
            <option>Full UK licence and car</option>
            <option>Full UK licence, no car</option>
            <option>I use public transport</option>
          </select>
        </Field>
        <Field label="Why would you like to join AngelCheck?" name="message" className="sm:col-span-2">
          <textarea id="message" name="message" rows={4} className="field resize-y" />
        </Field>
      </div>
      <div className="space-y-3">
        <Check name="right_to_work" error={errors.right_to_work}>
          I have the right to work in the UK. <span className="text-lime-600">*</span>
        </Check>
        <PrivacyCheck error={errors.privacy} />
      </div>
      <FormStatus state={state} />
      <SubmitButton state={state}>Join the AngelCheck Team</SubmitButton>
    </form>
  );
}
