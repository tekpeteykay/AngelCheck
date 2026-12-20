"use client";

import { Rich } from "../Rich";
import { useFormText } from "./FormText";
import { cx } from "../ui";
import { Check, CountrySelect, Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";

export function WelfareForm() {
  const t = useFormText();
  const w = t.welfare;
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/welfare");

  if (state.status === "done")
    return (
      <Success state={state} onReset={reset}>
        <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-navy-900/65">
          <Rich text={w.afterText} />
        </p>
      </Success>
    );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
      className="relative space-y-6"
    >
      <Honeypot />
      <fieldset className="space-y-5">
        <legend className="font-display text-[19px] font-medium text-navy-900">{w.aboutYou}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={w.fullName} name="full_name" required error={errors.full_name}>
            <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className="field" />
          </Field>
          <Field label={t.common.email} name="email" required error={errors.email}>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className="field" />
          </Field>
          <Field label={t.common.phone} name="phone" error={errors.phone} hint={w.phoneHint}>
            <PhoneInput error={errors.phone} />
          </Field>
          <Field label={w.country} name="country" required>
            <CountrySelect />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="font-display text-[19px] font-medium text-navy-900">{w.aboutConcern}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={w.firstName} name="person_first_name" hint={w.firstNameHint}>
            <input id="person_first_name" name="person_first_name" className="field" />
          </Field>
          <Field label={w.relationship} name="relationship" required error={errors.relationship}>
            <select id="relationship" name="relationship" defaultValue="" aria-invalid={!!errors.relationship} className="field">
              <option value="" disabled>
                {w.relationshipPlaceholder}
              </option>
              {t.options.relationships.filter((r) => r.value !== "myself").map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={w.area} name="service_area" required error={errors.service_area} hint={w.areaHint}>
            <input id="service_area" name="service_area" placeholder={w.areaPlaceholder} aria-invalid={!!errors.service_area} className="field" />
          </Field>
          <Field label={w.lastContact} name="last_contact">
            <select id="last_contact" name="last_contact" defaultValue="" className="field">
              <option value="">{w.lastContactNone}</option>
              {t.options.lastContact.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Field>
          <Field label={w.tried} name="tried" className="sm:col-span-2">
            <input id="tried" name="tried" placeholder={w.triedPlaceholder} className="field" />
          </Field>
          <Field label={w.concern} name="message" required error={errors.message} hint={w.concernHint} className="sm:col-span-2">
            <textarea id="message" name="message" rows={4} aria-invalid={!!errors.message} className="field resize-y" />
          </Field>
          <Field label={w.type} name="priority" required className="sm:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { v: "standard", t: w.standardTitle, d: w.standardText },
                { v: "priority", t: w.priorityTitle, d: w.priorityText },
              ].map((o, n) => (
                <label key={o.v} className="cursor-pointer">
                  <input type="radio" name="priority" value={o.v} defaultChecked={n === 0} className="peer sr-only" />
                  <span className="block rounded-2xl border-[1.5px] border-navy-800/15 bg-white p-4 transition peer-checked:border-navy-800 peer-checked:shadow-[0_0_0_4px_rgba(181,230,24,0.45)] peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50">
                    <span className="block font-semibold text-navy-900">{o.t}</span>
                    <span className="mt-1 block text-[13px] text-navy-900/70">{o.d}</span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
        </div>
      </fieldset>

      <div className="space-y-3">
        <Check name="not_emergency" error={errors.not_emergency}>
          <Rich text={w.notEmergency} /> <span className="text-lime-600">*</span>
        </Check>
        <PrivacyCheck error={errors.privacy} />
      </div>
      <p className={cx("rounded-2xl bg-mist px-4 py-3 text-[13.5px] text-navy-900/70")}>
        <Rich text={w.paymentNote} />
      </p>
      <FormStatus state={state} />
      <SubmitButton state={state}>{w.submit}</SubmitButton>
    </form>
  );
}
