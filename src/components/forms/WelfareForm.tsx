"use client";

import { fill } from "@/lib/cms/merge";
import { EMAIL_RE } from "@/lib/validation";
import { Rich } from "../Rich";
import { asOptions } from "./SelectField";
import { useT } from "../Language";
import { useFormText } from "./FormText";
import { Check, CountrySelect, Field, FormStatus, PhoneInput, PrivacyCheck, Success, useFormSubmit } from "./FormKit";
import { Choices, Talk, type Ask } from "./Talk";
import { firstWord } from "./useTalk";

export function WelfareForm() {
  const t = useFormText();
  const tr = useT();
  const { ask, welfare: w } = t;
  const { state, submit, reset } = useFormSubmit("/api/forms/welfare");

  if (state.status === "done")
    return (
      <Success state={state} onReset={reset}>
        <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-navy-900/65">
          <Rich text={w.afterText} />
        </p>
      </Success>
    );

  const people = t.options.relationships.filter((r) => r.value !== "myself");
  const kinds = [
    { value: "standard", label: w.standardTitle, note: w.standardText },
    { value: "priority", label: w.priorityTitle, note: w.priorityText },
  ];

  const steps = (name: string): Ask[] => [
    {
      key: "who", names: ["relationship", "person_first_name"], ask: ask.worried,
      said: (v) => [v.person_first_name, people.find((r) => r.value === v.relationship)?.label].filter(Boolean).join("\n"),
      check: (v): Record<string, string> => (v.relationship ? {} : { relationship: tr("Please choose your relationship.") }),
      body: (e) => (
        <div className="space-y-5">
          <Choices name="relationship" label={w.relationship} options={people} error={e.relationship} />
          <Field label={w.firstName} name="person_first_name" hint={w.firstNameHint}>
            <input id="person_first_name" name="person_first_name" className="field" />
          </Field>
        </div>
      ),
    },
    {
      key: "where", names: ["service_area"], ask: ask.whereTheyLive, label: w.area,
      said: (v) => v.service_area ?? "",
      check: (v): Record<string, string> => (v.service_area?.trim() ? {} : { service_area: tr("Please enter the town or postcode district.") }),
      body: (e) => (
        <Field label={w.area} name="service_area" required error={e.service_area} hint={w.areaHint}>
          <input id="service_area" name="service_area" placeholder={w.areaPlaceholder} aria-invalid={!!e.service_area} className="field" />
        </Field>
      ),
    },
    {
      key: "last", names: ["last_contact"], auto: true, ask: w.lastContact,
      said: (v) => (v.last_contact ? tr(v.last_contact) : w.lastContactNone),
      body: () => <Choices name="last_contact" label={w.lastContact} options={[...asOptions(t.options.lastContact, tr), { value: "", label: w.lastContactNone }]} defaultValue="" />,
    },
    {
      key: "worry", names: ["message", "tried"], ask: ask.worry, label: w.concern,
      said: (v) => [v.message, v.tried].filter(Boolean).join("\n"),
      check: (v): Record<string, string> => ((v.message ?? "").trim().length < 10 ? { message: tr("Please briefly describe your concern.") } : {}),
      body: (e) => (
        <div className="space-y-5">
          <Field label={w.concern} name="message" required error={e.message} hint={w.concernHint}>
            <textarea id="message" name="message" rows={4} aria-invalid={!!e.message} className="field resize-y" />
          </Field>
          <Field label={w.tried} name="tried">
            <input id="tried" name="tried" placeholder={w.triedPlaceholder} className="field" />
          </Field>
        </div>
      ),
    },
    {
      key: "type", names: ["priority"], auto: true, ask: w.type,
      said: (v) => kinds.find((k) => k.value === v.priority)?.label ?? "",
      body: () => <Choices name="priority" label={w.type} options={kinds} defaultValue="standard" />,
    },
    {
      key: "name", names: ["full_name", "country"], ask: ask.yourName, label: w.fullName,
      said: (v) => [v.full_name, v.country && tr(v.country)].filter(Boolean).join("\n"),
      check: (v): Record<string, string> => ((v.full_name ?? "").trim().length < 2 ? { full_name: tr("Please enter your full name.") } : {}),
      body: (e) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={w.fullName} name="full_name" required error={e.full_name}>
            <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!e.full_name} className="field" />
          </Field>
          <Field label={w.country} name="country" required>
            <CountrySelect />
          </Field>
        </div>
      ),
    },
    {
      key: "reach", names: ["email", "phone"], ask: fill(ask.reach, { name }), label: t.common.email,
      said: (v) => [v.email, v.phone].filter(Boolean).join("\n"),
      check: (v): Record<string, string> => (EMAIL_RE.test((v.email ?? "").trim()) ? {} : { email: tr("Please enter a valid email address.") }),
      body: (e) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.common.email} name="email" required error={e.email}>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!e.email} className="field" />
          </Field>
          <Field label={t.common.phone} name="phone" error={e.phone} hint={w.phoneHint}>
            <PhoneInput error={e.phone} />
          </Field>
        </div>
      ),
    },
    {
      key: "review", names: ["not_emergency", "privacy"], ask: ask.review, note: ask.reviewText,
      body: (e) => (
        <div className="space-y-3">
          <Check name="not_emergency" error={e.not_emergency}>
            <Rich text={w.notEmergency} /> <span className="text-lime-600">*</span>
          </Check>
          <PrivacyCheck error={e.privacy} />
          <p className="rounded-2xl bg-mist px-4 py-3 text-[13.5px] text-navy-900/70">
            <Rich text={w.paymentNote} />
          </p>
        </div>
      ),
    },
  ];

  return (
    <Talk
      id="welfare"
      days={1}
      steps={(v) => steps(firstWord(v.full_name))}
      send={(form) => submit(form)}
      sending={state.status === "sending"}
      submit={state.status === "sending" ? t.common.sending : w.submit}
      status={state.status === "error" ? <FormStatus state={state} /> : null}
    />
  );
}
