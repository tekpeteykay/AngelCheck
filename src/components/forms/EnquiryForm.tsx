"use client";

import { fill } from "@/lib/cms/merge";
import { Rich } from "../Rich";
import { useFormText } from "./FormText";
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
  const t = useFormText();
  const e2 = t.enquiry;
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/enquiry");

  if (state.status === "done")
    return (
      <Success state={state} onReset={reset} dark={dark}>
        {plan ? (
          <p className={cx("mt-3 max-w-xl text-[14.5px] leading-relaxed", dark ? "text-white/70" : "text-navy-900/65")}>
            <Rich text={fill(e2.planSuccess, { plan: plan.name })} />
          </p>
        ) : null}
      </Success>
    );

  const service = defaultService && t.options.services.some((s) => s.value === defaultService) ? defaultService : "";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget, plan ? { plan_id: plan.id } : {});
      }}
      className="relative space-y-5"
    >
      <Honeypot dark={dark} />
      {plan ? (
        <div className={cx("rounded-2xl px-4 py-3 text-[14px]", dark ? "bg-lime-500/15 text-lime-300" : "bg-lime-300/50 text-navy-900")}>
          <Rich text={fill(e2.planNote, { plan: plan.name })} />
        </div>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.common.fullName} name="full_name" required error={errors.full_name} dark={dark}>
          <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className={cx("field", dark && "field-dark")} />
        </Field>
        <Field label={t.common.email} name="email" required error={errors.email} dark={dark}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className={cx("field", dark && "field-dark")} />
        </Field>
        <Field label={t.common.phone} name="phone" error={errors.phone} hint={t.common.phoneHint} dark={dark}>
          <PhoneInput error={errors.phone} dark={dark} />
        </Field>
        <Field label={t.common.country} name="country" dark={dark} required>
          <CountrySelect dark={dark} />
        </Field>
        <Field label={e2.area} name="service_area" required error={errors.service_area} hint={e2.areaHint} dark={dark}>
          <input id="service_area" name="service_area" defaultValue={defaultArea} placeholder={e2.areaPlaceholder} aria-invalid={!!errors.service_area} className={cx("field", dark && "field-dark")} />
        </Field>
        <Field label={e2.service} name="service" required error={errors.service} dark={dark}>
          <select id="service" name="service" defaultValue={service} aria-invalid={!!errors.service} className={cx("field", dark && "field-dark")}>
            <option value="" disabled>
              {e2.servicePlaceholder}
            </option>
            {t.options.services.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={e2.who} name="relationship" required error={errors.relationship} dark={dark} className="sm:col-span-2">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={e2.who}>
            {t.options.relationships.map((r) => (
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
          label={e2.message}
          name="message"
          hint={e2.messageHint}
          dark={dark}
          className="sm:col-span-2"
        >
          <textarea id="message" name="message" rows={4} className={cx("field resize-y", dark && "field-dark")} placeholder={e2.messagePlaceholder} />
        </Field>
      </div>
      <div className="space-y-3">
        <PrivacyCheck error={errors.privacy} dark={dark} />
        <Check name="marketing" dark={dark}>
          <Rich text={e2.marketing} />
        </Check>
      </div>
      <FormStatus state={state} dark={dark} />
      <SubmitButton state={state} tone={dark ? "lime" : "navy"}>
        {e2.submit}
      </SubmitButton>
    </form>
  );
}
