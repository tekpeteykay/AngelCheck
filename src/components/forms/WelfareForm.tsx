"use client";

import { relationships } from "@/lib/content";
import { cx } from "../ui";
import { Check, CountrySelect, Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";

export function WelfareForm() {
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/welfare");

  if (state.status === "done")
    return (
      <Success state={state} onReset={reset}>
        <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-navy-900/65">
          We will not ask for an exact address until your identity and the request have been screened. If you believe someone is in immediate danger, call <a href="tel:999" className="font-semibold underline">999</a> now.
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
        <legend className="font-display text-[19px] font-medium text-navy-900">About you</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your full name" name="full_name" required error={errors.full_name}>
            <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className="field" />
          </Field>
          <Field label="Email" name="email" required error={errors.email}>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className="field" />
          </Field>
          <Field label="Telephone" name="phone" error={errors.phone} hint="So we can verify your request quickly">
            <PhoneInput error={errors.phone} />
          </Field>
          <Field label="Where are you based?" name="country" required>
            <CountrySelect />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="font-display text-[19px] font-medium text-navy-900">About your concern</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Their first name" name="person_first_name" hint="First name only for now">
            <input id="person_first_name" name="person_first_name" className="field" />
          </Field>
          <Field label="Your relationship to them" name="relationship" required error={errors.relationship}>
            <select id="relationship" name="relationship" defaultValue="" aria-invalid={!!errors.relationship} className="field">
              <option value="" disabled>
                Choose one
              </option>
              {relationships.filter((r) => r.value !== "myself").map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Town or postcode district" name="service_area" required error={errors.service_area} hint="Not the full address. We ask for that only after screening.">
            <input id="service_area" name="service_area" placeholder="e.g. Wolverhampton or WV3" aria-invalid={!!errors.service_area} className="field" />
          </Field>
          <Field label="When did you last hear from them?" name="last_contact">
            <select id="last_contact" name="last_contact" defaultValue="" className="field">
              <option value="">Prefer not to say</option>
              <option>Within the last 24 hours</option>
              <option>1–3 days ago</option>
              <option>4–7 days ago</option>
              <option>More than a week ago</option>
            </select>
          </Field>
          <Field label="What have you tried so far?" name="tried" className="sm:col-span-2">
            <input id="tried" name="tried" placeholder="e.g. phone calls, messages, neighbours" className="field" />
          </Field>
          <Field label="Briefly describe your concern" name="message" required error={errors.message} hint="Please avoid medical details." className="sm:col-span-2">
            <textarea id="message" name="message" rows={4} aria-invalid={!!errors.message} className="field resize-y" />
          </Field>
          <Field label="Type of check" name="priority" required className="sm:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { v: "standard", t: "Standard welfare check", d: "Arranged after screening." },
                { v: "priority", t: "Priority welfare check", d: "Subject to screening and availability. Not an emergency service." },
              ].map((o, n) => (
                <label key={o.v} className="cursor-pointer">
                  <input type="radio" name="priority" value={o.v} defaultChecked={n === 0} className="peer sr-only" />
                  <span className="block rounded-2xl border-[1.5px] border-navy-800/15 bg-white p-4 transition peer-checked:border-navy-800 peer-checked:shadow-[0_0_0_4px_rgba(181,230,24,0.45)] peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50">
                    <span className="block font-semibold text-navy-900">{o.t}</span>
                    <span className="mt-1 block text-[13px] text-navy-900/60">{o.d}</span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
        </div>
      </fieldset>

      <div className="space-y-3">
        <Check name="not_emergency" error={errors.not_emergency}>
          I confirm this is <strong>not an emergency</strong>. If I believe someone is in immediate danger I will call 999. <span className="text-lime-600">*</span>
        </Check>
        <PrivacyCheck error={errors.privacy} />
      </div>
      <p className={cx("rounded-2xl bg-mist px-4 py-3 text-[13.5px] text-navy-900/70")}>
        No payment is taken at this stage. If your request is accepted after screening, we will confirm the price and send a secure payment link.
      </p>
      <FormStatus state={state} />
      <SubmitButton state={state}>Request a Welfare Check</SubmitButton>
    </form>
  );
}
