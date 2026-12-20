"use client";

import { Check, Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";
import { Rich } from "../Rich";
import { useFormText } from "./FormText";

export function CareersForm() {
  const t = useFormText();
  const c = t.careers;
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/career");
  if (state.status === "done") return <Success state={state} onReset={reset} />;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} className="relative space-y-5">
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.common.fullName} name="full_name" required error={errors.full_name}>
          <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className="field" />
        </Field>
        <Field label={t.common.email} name="email" required error={errors.email}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className="field" />
        </Field>
        <Field label={t.common.phone} name="phone" error={errors.phone}>
          <PhoneInput error={errors.phone} />
        </Field>
        <Field label={c.area} name="service_area" required error={errors.service_area} hint={c.areaHint}>
          <input id="service_area" name="service_area" aria-invalid={!!errors.service_area} className="field" />
        </Field>
        <Field label={c.availability} name="availability">
          <select id="availability" name="availability" defaultValue={t.options.availability.at(-1)} className="field">
            {t.options.availability.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
        <Field label={c.experience} name="experience">
          <select id="experience" name="experience" defaultValue={t.options.experience[1] ?? t.options.experience[0]} className="field">
            {t.options.experience.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
        <Field label={c.driving} name="driver" className="sm:col-span-2">
          <select id="driver" name="driver" defaultValue={t.options.driving[0]} className="field">
            {t.options.driving.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
        <Field label={c.message} name="message" className="sm:col-span-2">
          <textarea id="message" name="message" rows={4} className="field resize-y" />
        </Field>
      </div>
      <div className="space-y-3">
        <Check name="right_to_work" error={errors.right_to_work}>
          <Rich text={c.rightToWork} /> <span className="text-lime-600">*</span>
        </Check>
        <PrivacyCheck error={errors.privacy} />
      </div>
      <FormStatus state={state} />
      <SubmitButton state={state}>{c.submit}</SubmitButton>
    </form>
  );
}
