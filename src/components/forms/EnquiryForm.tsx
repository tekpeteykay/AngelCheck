"use client";

import { enquiryServices, relationships } from "@/lib/content";
import { cx } from "../ui";
import { Check, CountrySelect, Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";

export function EnquiryForm({
  defaultService,
  defaultArea,
  plan,
  dark = false,
}: {
  defaultService?: string;
  defaultArea?: string;
  plan?: { id: string; name: string } | null;
  dark?: boolean;
}) {
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/enquiry");

  if (state.status === "done")
    return (
      <Success state={state} onReset={reset} dark={dark}>
        {plan ? (
          <p className={cx("mt-3 max-w-xl text-[14.5px] leading-relaxed", dark ? "text-white/70" : "text-navy-900/65")}>
            Once we have confirmed suitability and availability for the <strong>{plan.name}</strong> plan, we will send you a secure Stripe payment link. No payment is taken before then.
          </p>
        ) : null}
      </Success>
    );

  const service = defaultService && enquiryServices.some((s) => s.value === defaultService) ? defaultService : "";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget, plan ? { plan_id: plan.id } : {});
      }}
      className="relative space-y-5"
    >
      <Honeypot />
      {plan ? (
        <div className={cx("rounded-2xl px-4 py-3 text-[14px]", dark ? "bg-lime-500/15 text-lime-300" : "bg-lime-300/50 text-navy-900")}>
          Enquiring about the <strong>{plan.name}</strong> plan. Payment is only requested after we confirm suitability.
        </div>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="full_name" required error={errors.full_name} dark={dark}>
          <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className={cx("field", dark && "field-dark")} />
        </Field>
        <Field label="Email" name="email" required error={errors.email} dark={dark}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className={cx("field", dark && "field-dark")} />
        </Field>
        <Field label="Telephone" name="phone" error={errors.phone} hint="International format" dark={dark}>
          <PhoneInput error={errors.phone} dark={dark} />
        </Field>
        <Field label="Your country" name="country" dark={dark} required>
          <CountrySelect dark={dark} />
        </Field>
        <Field label="Service area" name="service_area" required error={errors.service_area} hint="Town or postcode district only, e.g. Dudley or DY1" dark={dark}>
          <input id="service_area" name="service_area" defaultValue={defaultArea} placeholder="e.g. Halesowen or B63" aria-invalid={!!errors.service_area} className={cx("field", dark && "field-dark")} />
        </Field>
        <Field label="Service" name="service" required error={errors.service} dark={dark}>
          <select id="service" name="service" defaultValue={service} aria-invalid={!!errors.service} className={cx("field", dark && "field-dark")}>
            <option value="" disabled>
              Choose a service
            </option>
            {enquiryServices.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Who is the support for?" name="relationship" required error={errors.relationship} dark={dark} className="sm:col-span-2">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who is the support for?">
            {relationships.map((r) => (
              <label key={r.value} className="cursor-pointer">
                <input type="radio" name="relationship" value={r.value} className="peer sr-only" />
                <span
                  className={cx(
                    "inline-flex rounded-full border-[1.5px] px-4 py-2.5 text-[14px] font-medium transition peer-checked:border-lime-500 peer-checked:bg-lime-500 peer-checked:text-navy-900 peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50",
                    dark ? "border-white/20 text-white/85" : "border-navy-800/15 bg-white text-navy-900",
                  )}
                >
                  {r.label}
                </span>
              </label>
            ))}
          </div>
        </Field>
        <Field
          label="Brief message"
          name="message"
          hint="Please don’t include medical or other sensitive information here."
          dark={dark}
          className="sm:col-span-2"
        >
          <textarea id="message" name="message" rows={4} className={cx("field resize-y", dark && "field-dark")} placeholder="Tell us a little about what you need" />
        </Field>
      </div>
      <div className="space-y-3">
        <PrivacyCheck error={errors.privacy} dark={dark} />
        <Check name="marketing" dark={dark}>
          I’d like to receive occasional AngelCheck news and launch updates. You can unsubscribe at any time.
        </Check>
      </div>
      <FormStatus state={state} dark={dark} />
      <SubmitButton state={state} tone={dark ? "lime" : "navy"}>
        Submit Enquiry
      </SubmitButton>
    </form>
  );
}
