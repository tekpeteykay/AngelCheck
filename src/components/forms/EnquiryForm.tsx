"use client";

import { fill } from "@/lib/cms/merge";
import { EMAIL_RE } from "@/lib/validation";
import { Rich } from "../Rich";
import { useT } from "../Language";
import { useFormText } from "./FormText";
import { cx } from "../ui";
import { Check, CountrySelect, Field, FormStatus, PhoneInput, PrivacyCheck, Success, useFormSubmit } from "./FormKit";
import { Choices, Talk, type Ask } from "./Talk";
import { firstWord } from "./useTalk";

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
  const tr = useT();
  const { ask, enquiry: e2 } = t;
  const { state, submit, reset } = useFormSubmit("/api/forms/enquiry");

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
  const field = cx("field", dark && "field-dark");
  const named = (list: { value: string; label: string }[], v?: string) => list.find((o) => o.value === v)?.label ?? "";

  const steps = (me: boolean, name: string): Ask[] => [
    {
      key: "who", names: ["relationship"], auto: true, ask: e2.who,
      said: (v) => named(t.options.relationships, v.relationship),
      check: (v): Record<string, string> => (v.relationship ? {} : { relationship: tr("Please tell us who the support is for.") }),
      body: (e) => <Choices name="relationship" label={e2.who} options={t.options.relationships} error={e.relationship} dark={dark} />,
    },
    {
      key: "help", names: ["service"], auto: true, ask: ask.help, label: e2.service,
      said: (v) => named(t.options.services, v.service),
      check: (v): Record<string, string> => (v.service ? {} : { service: tr("Please choose a service.") }),
      body: (e) => <Choices name="service" label={ask.help} options={t.options.services} defaultValue={service} error={e.service} dark={dark} />,
    },
    {
      key: "where", names: ["service_area"], ask: me ? ask.whereYouLive : ask.whereTheyLive, label: e2.area,
      said: (v) => v.service_area ?? "",
      check: (v): Record<string, string> => (v.service_area?.trim() ? {} : { service_area: tr("Please enter a town or postcode district.") }),
      body: (e) => (
        <Field label={e2.area} name="service_area" required error={e.service_area} hint={e2.areaHint} dark={dark}>
          <input id="service_area" name="service_area" defaultValue={defaultArea} placeholder={e2.areaPlaceholder} aria-invalid={!!e.service_area} className={field} />
        </Field>
      ),
    },
    {
      key: "more", names: ["message"], optional: true, ask: ask.more, label: e2.message,
      said: (v) => v.message ?? "",
      body: () => (
        <Field label={e2.message} name="message" hint={e2.messageHint} dark={dark}>
          <textarea id="message" name="message" rows={4} className={cx(field, "resize-y")} placeholder={e2.messagePlaceholder} />
        </Field>
      ),
    },
    {
      key: "name", names: ["full_name", "country"], ask: ask.yourName, label: t.common.fullName,
      said: (v) => [v.full_name, v.country && tr(v.country)].filter(Boolean).join("\n"),
      check: (v): Record<string, string> => ((v.full_name ?? "").trim().length < 2 ? { full_name: tr("Please enter your full name.") } : {}),
      body: (e) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.common.fullName} name="full_name" required error={e.full_name} dark={dark}>
            <input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!e.full_name} className={field} />
          </Field>
          <Field label={t.common.country} name="country" dark={dark} required>
            <CountrySelect dark={dark} />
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
          <Field label={t.common.email} name="email" required error={e.email} dark={dark}>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!e.email} className={field} />
          </Field>
          <Field label={t.common.phone} name="phone" error={e.phone} hint={t.common.phoneHint} dark={dark}>
            <PhoneInput error={e.phone} dark={dark} />
          </Field>
        </div>
      ),
    },
    {
      key: "review", names: ["privacy"], ask: ask.review, note: ask.reviewText,
      body: (e) => (
        <div className="space-y-3">
          <PrivacyCheck error={e.privacy} dark={dark} />
          <Check name="marketing" dark={dark}>
            <Rich text={e2.marketing} />
          </Check>
        </div>
      ),
    },
  ];

  return (
    <Talk
      id="enquiry"
      steps={(v) => steps(v.relationship === "myself", firstWord(v.full_name))}
      prefer={{ ...(service ? { service } : {}), ...(defaultArea ? { service_area: defaultArea } : {}) }}
      send={(form) => submit(form, plan ? { plan_id: plan.id } : {})}
      sending={state.status === "sending"}
      submit={state.status === "sending" ? t.common.sending : e2.submit}
      status={state.status === "error" ? <FormStatus state={state} dark={dark} /> : null}
      dark={dark}
      top={
        plan ? (
          <div className={cx("mb-6 rounded-2xl px-4 py-3 text-[14px]", dark ? "bg-lime-500/15 text-lime-300" : "bg-lime-300/50 text-navy-900")}>
            <Rich text={fill(e2.planNote, { plan: plan.name })} />
          </div>
        ) : null
      }
    />
  );
}
