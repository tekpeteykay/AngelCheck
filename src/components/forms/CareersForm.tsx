"use client";

import { Check, Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";
import { Rich } from "../Rich";
import { asOptions, SelectField } from "./SelectField";
import { useT } from "../Language";
import { useFormText } from "./FormText";

export function CareersForm() {
  const t = useFormText();
  const tr = useT();
  const c = t.careers;
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/career");
  if (state.status === "done") return <Success state={state} onReset={reset} />;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} className="relative space-y-5">
      <Honeypot />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
          <SelectField name="availability" options={asOptions(t.options.availability, tr)} defaultValue={t.options.availability.at(-1)} />
        </Field>
        <Field label={c.experience} name="experience">
          <SelectField name="experience" options={asOptions(t.options.experience, tr)} defaultValue={t.options.experience[1] ?? t.options.experience[0]} />
        </Field>
        <Field label={c.driving} name="driver" className="sm:col-span-2">
          <SelectField name="driver" options={asOptions(t.options.driving, tr)} defaultValue={t.options.driving[0]} />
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
