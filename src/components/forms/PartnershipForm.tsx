"use client";

import { cx } from "../ui";
import { Field, FormStatus, Honeypot, PhoneInput, PrivacyCheck, SubmitButton, Success, useFormSubmit } from "./FormKit";
import { asOptions, SelectField } from "./SelectField";
import { useT } from "../Language";
import { useFormText } from "./FormText";

export function PartnershipForm({ dark = true }: { dark?: boolean }) {
  const t = useFormText();
  const tr = useT();
  const pt = t.partnership;
  const orgTypes = t.options.organisationTypes;
  const { state, errors, submit, reset } = useFormSubmit("/api/forms/partnership");
  if (state.status === "done") return <Success state={state} onReset={reset} dark={dark} />;
  const f = cx("field", dark && "field-dark");
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} className="relative space-y-5">
      <Honeypot dark={dark} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label={pt.fullName} name="full_name" required error={errors.full_name} dark={dark}>
          <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className={f} />
        </Field>
        <Field label={pt.email} name="email" required error={errors.email} dark={dark}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className={f} />
        </Field>
        <Field label={pt.organisation} name="organisation" required error={errors.organisation} dark={dark}>
          <input id="organisation" name="organisation" autoComplete="organization" aria-invalid={!!errors.organisation} className={f} />
        </Field>
        <Field label={pt.role} name="role" dark={dark}>
          <input id="role" name="role" autoComplete="organization-title" className={f} />
        </Field>
        <Field label={pt.type} name="org_type" required dark={dark}>
          <SelectField name="org_type" options={asOptions(orgTypes, tr)} defaultValue={orgTypes[0]} dark={dark} />
        </Field>
        <Field label={t.common.phone} name="phone" error={errors.phone} dark={dark}>
          <PhoneInput error={errors.phone} dark={dark} />
        </Field>
        <Field label={pt.areas} name="service_area" dark={dark} className="sm:col-span-2">
          <input id="service_area" name="service_area" placeholder={pt.areasPlaceholder} className={f} />
        </Field>
        <Field label={pt.message} name="message" required error={errors.message} hint={pt.messageHint} dark={dark} className="sm:col-span-2">
          <textarea id="message" name="message" rows={4} aria-invalid={!!errors.message} className={cx(f, "resize-y")} />
        </Field>
      </div>
      <PrivacyCheck error={errors.privacy} dark={dark} />
      <FormStatus state={state} dark={dark} />
      <SubmitButton state={state} tone={dark ? "lime" : "navy"}>{pt.submit}</SubmitButton>
    </form>
  );
}
