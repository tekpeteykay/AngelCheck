"use client";

import { isValidPhoneNumber } from "libphonenumber-js";
import { LiquidButton } from "./LiquidButton";
import { PhoneField } from "./forms/PhoneField";
import { AddressFinder } from "./forms/AddressFinder";
import { PostcodeLookup, type PostcodeInfo } from "./forms/PostcodeLookup";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Plan } from "@/lib/pricing";
import { BILLING_PERIODS_PER_YEAR, FOUNDING_OFFER_MONTHS, gbp } from "@/lib/pricing";
import { useFormText } from "./forms/FormText";
import { HumanCheck, resetHumanChecks } from "./forms/HumanCheck";
import type { Content } from "@/lib/cms/defaults";
import { fill } from "@/lib/cms/merge";
import type { CoverageArea } from "@/lib/coverage";
import { useLang, useT } from "./Language";
import { localePath } from "@/lib/i18n/config";
import { Rich } from "./Rich";
import { checkCoverage, checkVisitPostcode, fullPostcode } from "@/lib/coverage";
import { CountrySelect } from "./forms/FormKit";
import { Icon } from "./Icon";
import { cx } from "./ui";

type Tab = "subscription" | "international" | "one-off";
const step2Fields = ["full_name", "email", "phone", "relationship", "person_name", "address_line", "town", "postcode", "start_date"];

export function BookingFlow({
  plans,
  foundingRemaining,
  initialPlan,
  text,
  areas,
  addressSearch = false,
}: {
  plans: Plan[];
  foundingRemaining: number;
  initialPlan?: string;
  text: Content["book"]["flow"];
  areas: CoverageArea[];
  /** True when UK address search is switched on (IDEAL_POSTCODES_API_KEY). */
  addressSearch?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const relationships = useFormText().options.relationships;
  const tabs: { key: Tab; label: string }[] = [
    { key: "subscription", label: text.tabPlans },
    { key: "international", label: text.tabInternational },
    { key: "one-off", label: text.tabOneOff },
  ];
  const initial = plans.find((p) => p.id === initialPlan) ?? plans.find((p) => p.highlight && p.kind === "subscription") ?? plans[0];
  const [planId, setPlanId] = useState(initial.id);
  const [tab, setTab] = useState<Tab>(initial.kind);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  const [relationship, setRelationship] = useState("parent-relative");
  const [postcode, setPostcode] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [town, setTown] = useState("");
  const [county, setCounty] = useState("");
  // Free postcode lookup fills the town and county once a real postcode is chosen.
  const onPostcodeFound = useCallback((p: PostcodeInfo) => {
    setPostcode(p.postcode);
    if (p.town) setTown(p.town);
    setCounty(p.county);
  }, []);
  // With address search on, people search first and only see the boxes once they pick or choose to type it.
  const [addressMode, setAddressMode] = useState<"search" | "fields">(addressSearch ? "search" : "fields");
  const started = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    started.current = Date.now();
  }, []);

  const plan = plans.find((p) => p.id === planId)!;
  const founding = foundingRemaining > 0 && !!plan.introPence;
  const today = founding ? plan.introPence! : plan.standardPence;
  const recurring = plan.kind !== "one-off";
  const coverage = useMemo(() => (postcode.trim().length >= 2 ? checkCoverage(postcode, areas) : null), [postcode, areas]);
  // While typing, "DY1" is enough to say we cover the area. To book, it must be the whole postcode.
  const visitArea = useMemo(() => checkVisitPostcode(postcode, areas), [postcode, areas]);
  const [review, setReview] = useState<{ who: string; address: string[]; contact: string[]; start: string } | null>(null);
  const minDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const go = (n: number) => {
    setStep(n);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const validateStep2 = () => {
    const f = formRef.current!;
    const v = (n: string) => f.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value.trim() ?? "";
    const e: Record<string, string> = {};
    if (v("full_name").length < 2) e.full_name = t("Please enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("email"))) e.email = t("Please enter a valid email address.");
    if (!v("phone")) e.phone = t("Please enter a phone number.");
    else if (!isValidPhoneNumber(v("phone"))) e.phone = t("That phone number isn’t valid. Check the number of digits.");
    if (relationship !== "myself" && v("person_name").length < 2) e.person_name = t("Please enter their name.");
    if (v("address_line").length < 3) e.address_line = t("Please enter the visit address.");
    if (v("town").length < 2) e.town = t("Please enter the town.");
    if (visitArea.status === "invalid") e.postcode = t("Please enter a full UK postcode.");
    else if (visitArea.status === "not-covered") e.postcode = t("{district} is outside our launch areas.", { district: visitArea.district });
    setErrors(e);
    if (Object.keys(e).length) {
      f.querySelector<HTMLElement>(`#${Object.keys(e)[0]}, [name="${Object.keys(e)[0]}"]:not([type="hidden"])`)?.focus();
      return false;
    }
    setReview({
      who: relationship === "myself" ? v("full_name") : v("person_name"),
      address: [v("address_line"), v("town"), v("county"), fullPostcode(postcode) ?? postcode].filter(Boolean),
      contact: [v("full_name"), v("email"), v("phone")],
      start: v("start_date"),
    });
    return true;
  };

  async function submit() {
    const f = formRef.current!;
    const fd = new FormData(f);
    const data: Record<string, unknown> = { _started: started.current, plan_id: planId };
    for (const [k, val] of fd.entries()) data[k] = typeof val === "string" ? val : "";
    f.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((c) => (data[c.name] = c.checked));
    setStatus("sending");
    setErrors({});
    try {
      const res = await fetch("/api/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, _lang: lang }) });
      const json = await res.json();
      resetHumanChecks();
      if (!res.ok || !json.ok) {
        setStatus("error");
        // The server answers in English.
        setMessage(t(json.error || "Something went wrong. Please try again."));
        setErrors(Object.fromEntries(Object.entries<string>(json.errors || {}).map(([k, v]) => [k, t(v)])));
        const keys = Object.keys(json.errors || {});
        if (keys.some((k) => k === "plan_id")) go(1);
        else if (keys.some((k) => step2Fields.includes(k))) go(2);
        return;
      }
      window.location.href = localePath(json.redirect, lang);
    } catch {
      setStatus("error");
      setMessage(t("We couldn’t reach the server. Please check your connection and try again."));
    }
  }

  const err = (n: string) => (errors[n] ? <p className="mt-1.5 text-[13px] font-medium text-[#d2373c]">{errors[n]}</p> : null);
  const label = (words: string, req = true) => (
    <span className="mb-2 block text-[13.5px] font-semibold text-navy-900">
      {words}
      {req ? <span className="text-lime-600"> *</span> : <span className="font-normal text-navy-900/65"> {t("(optional)")}</span>}
    </span>
  );

  return (
    <div ref={topRef} className="scroll-mt-28 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step === 1) go(2);
          else if (step === 2) {
            if (validateStep2()) go(3);
          } else submit();
        }}
        className="relative rounded-[1.75rem] bg-white p-5 sm:p-8"
      >
        <HumanCheck />
        <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
          <input type="text" name="ac_hp" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="true" />
        </div>

        {/* Stepper */}
        <ol className="mb-8 grid grid-cols-3 gap-2" aria-label={t("Booking steps")}>
          {[text.step1, text.step2, text.step3].map((s, n) => {
            const i = n + 1;
            const done = step > i;
            return (
              <li key={s}>
                <button
                  type="button"
                  disabled={i > step}
                  onClick={() => go(i)}
                  aria-current={step === i ? "step" : undefined}
                  className={cx(
                    "flex w-full items-center gap-2 rounded-full p-1.5 pe-3 text-start text-[13px] font-semibold transition sm:text-[14px]",
                    step === i ? "bg-navy-800 text-white" : done ? "bg-lime-500 text-navy-900" : "bg-mist text-navy-900/65",
                  )}
                >
                  <span className={cx("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full", step === i ? "bg-lime-500 text-navy-900" : done ? "bg-navy-900 text-lime-400" : "bg-white")}>
                    {done ? <Icon name="tick" size={16} /> : i}
                  </span>
                  <span className="truncate">{s}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Step 1 */}
        <section hidden={step !== 1} aria-label={t("Choose service")}>
          <h2 className="text-[26px] font-medium text-navy-900">{text.chooseTitle}</h2>
          <div role="tablist" className="mt-5 flex flex-wrap gap-2">
            {tabs.map((x) => (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={tab === x.key}
                onClick={() => setTab(x.key)}
                className={cx("rounded-full px-4 py-2 text-[14px] font-semibold transition", tab === x.key ? "bg-navy-800 text-white" : "bg-mist text-navy-900 hover:bg-mist-200")}
              >
                {x.label}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label={t("Services")} className="mt-5 grid gap-3 sm:grid-cols-2">
            {plans
              .filter((p) => p.kind === tab)
              .map((p) => {
                const sel = p.id === planId;
                const price = foundingRemaining > 0 && p.introPence ? p.introPence : p.standardPence;
                return (
                  <label key={p.id} className="block">
                    <input type="radio" name="plan_radio" value={p.id} checked={sel} onChange={() => setPlanId(p.id)} className="peer sr-only" />
                    <span
                      className={cx(
                        "flex h-full flex-col rounded-[1.3rem] border-[1.5px] p-5 transition peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50",
                        sel ? "border-navy-800 bg-lime-500/15 shadow-[0_0_0_3px_rgba(181,230,24,0.6)]" : "border-navy-800/12 hover:border-navy-800/40",
                      )}
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="font-display text-[18px] font-medium text-navy-900">{p.name}</span>
                        <span className={cx("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", sel ? "border-navy-800 bg-navy-800 text-lime-400" : "border-navy-800/25")}>
                          {sel ? <Icon name="tick" size={13} strokeWidth={2.6} /> : null}
                        </span>
                      </span>
                      <span className="mt-1 text-[13.5px] text-navy-900/65">{p.allowance}</span>
                      <span className="mt-4 font-display text-[28px] font-semibold text-navy-900">
                        {gbp(price)}
                        <span className="ms-1 text-[13px] font-normal text-navy-900/65">{p.kind === "one-off" ? t("one-off") : t("/ 4 weeks")}</span>
                      </span>
                      {foundingRemaining > 0 && p.introPence ? <span className="text-[12.5px] text-navy-900/65">{t("Standard {price}", { price: gbp(p.standardPence) })}</span> : null}
                    </span>
                  </label>
                );
              })}
          </div>
          {err("plan_id")}
          <p className="mt-5 text-[13.5px] text-navy-900/70">
            <Rich text={t("Need a welfare check? Those are screened first, so please [request one here](/welfare-checks#request).")} linkClassName="font-semibold text-navy-800 underline" />
          </p>
        </section>

        {/* Step 2 */}
        <section hidden={step !== 2} aria-label={t("Your details")} className="space-y-6">
          <div>
            <h2 className="text-[26px] font-medium text-navy-900">{text.detailsTitle}</h2>
            <p className="mt-1 text-[14.5px] text-navy-900/70">{text.detailsText}</p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label className="block">{label(t("Full name"))}<input name="full_name" autoComplete="name" aria-invalid={!!errors.full_name} className="field" />{err("full_name")}</label>
            <label className="block">{label(t("Email"))}<input name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} className="field" />{err("email")}</label>
            <div>
              {label(t("Phone"))}
              <PhoneField error={errors.phone} required />
            </div>
            <div><label htmlFor="country">{label(t("Your country"))}</label><CountrySelect /></div>
          </div>

          <div>
            <h3 className="font-display text-[20px] font-medium text-navy-900">{text.whoTitle}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {relationships.filter((r) => r.value !== "organisation").map((r) => (
                <label key={r.value}>
                  <input type="radio" name="relationship" value={r.value} checked={relationship === r.value} onChange={() => setRelationship(r.value)} className="peer sr-only" />
                  <span className="inline-flex rounded-full border-[1.5px] border-navy-800/15 bg-white px-4 py-2.5 text-[14px] font-medium text-navy-900 transition peer-checked:border-lime-500 peer-checked:bg-lime-500 peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50">{r.label}</span>
                </label>
              ))}
            </div>
            {err("relationship")}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {relationship !== "myself" ? (
              <label className="block sm:col-span-2">{label(t("Their full name"))}<input name="person_name" aria-invalid={!!errors.person_name} className="field" />{err("person_name")}</label>
            ) : null}
            {addressMode === "search" ? (
              <div className="sm:col-span-2">
                <AddressFinder
                  text={text}
                  invalid={!!(errors.address_line || errors.town || errors.postcode)}
                  onPick={(a) => {
                    setAddressLine(a.line1);
                    setTown(a.town);
                    setPostcode(a.postcode);
                    setAddressMode("fields");
                  }}
                  onManual={() => setAddressMode("fields")}
                />
                {errors.address_line || errors.town || errors.postcode ? <p className="mt-1.5 text-[13px] font-medium text-[#d2373c]">{text.addressRequired}</p> : null}
              </div>
            ) : null}
            <div className={addressMode === "search" ? "hidden" : "contents"}>
            <div className="sm:col-span-2">
              <PostcodeLookup
                value={postcode}
                onChange={setPostcode}
                onFound={onPostcodeFound}
                hint={text.postcodeHint}
                notFound={text.postcodeNotFound}
                invalid={!!errors.postcode}
                label={label(t("Postcode"))}
                below={
                  coverage?.status === "not-covered" ? (
                    <p className="mt-1.5 text-[13px] font-medium leading-snug text-[#d2373c]">
                      <Rich
                        text={t("{district} is outside our launch areas: {areas}. [Register interest](/contact?area={district}#coverage) and we’ll tell you when we reach you.", { district: coverage.district, areas: areas.map((a) => a.name).join(", ") })}
                        linkClassName="underline"
                      />
                    </p>
                  ) : errors.postcode ? (
                    err("postcode")
                  ) : visitArea.status === "covered" && coverage?.status === "covered" ? (
                    <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-lime-600"><Icon name="tick" size={14} /> {t("In our {area} coverage area", { area: coverage.area })}</p>
                  ) : undefined
                }
              />
            </div>
            <label className="block sm:col-span-2">
              <span className="flex items-baseline justify-between gap-3">
                {label(t("House number and street"))}
                {addressSearch ? (
                  <button type="button" onClick={() => setAddressMode("search")} className="cursor-pointer text-[13px] font-semibold text-navy-800 underline">
                    {text.addressSearchAgain}
                  </button>
                ) : null}
              </span>
              <input name="address_line" autoComplete="address-line1" placeholder={t("e.g. 14 High Street")} value={addressLine} onChange={(e) => setAddressLine(e.target.value)} aria-invalid={!!errors.address_line} className="field" />
              {err("address_line")}
            </label>
            <label className="block">{label(t("Town"))}<input name="town" autoComplete="address-level2" value={town} onChange={(e) => setTown(e.target.value)} aria-invalid={!!errors.town} className="field" />{err("town")}</label>
            <label className="block">{label(text.countyLabel, false)}<input name="county" autoComplete="address-level1" value={county} onChange={(e) => setCounty(e.target.value)} className="field" /></label>
            </div>
            <label className="block">{label(t("Preferred start date"), false)}<input name="start_date" type="date" min={minDate} aria-invalid={!!errors.start_date} className="field" />{err("start_date")}</label>
            <label className="block sm:col-span-2">
              {label(t("Anything we should know?"), false)}
              <textarea name="notes" rows={3} placeholder={t("Preferred days, interests, access notes. Please no medical details.")} className="field resize-y" />
            </label>
          </div>
        </section>

        {/* Step 3 */}
        <section hidden={step !== 3} aria-label={t("Review and pay")} className="space-y-5">
          <h2 className="text-[26px] font-medium text-navy-900">{text.reviewTitle}</h2>
          <dl className="divide-y divide-navy-900/8 rounded-[1.3rem] bg-mist px-5">
            {review ? (
              <>
                <Row k={t("Visits for")} v={review.who} change={() => go(2)} />
                <Row k={t("Visit address")} v={review.address.join("\n")} change={() => go(2)} />
                <Row k={t("Your details")} v={review.contact.join("\n")} change={() => go(2)} />
                {review.start ? <Row k={t("Preferred start date")} v={new Date(`${review.start}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} change={() => go(2)} /> : null}
              </>
            ) : null}
            <Row k={t("Service")} v={`${plan.name} · ${plan.allowance}`} change={() => go(1)} />
            <Row k={t("Pay today")} v={t("{price} including VAT", { price: gbp(today) })} />
            {recurring ? (
              <>
                <Row k={t("Billing")} v={t("Every 4 weeks ({periods} payments a year)", { periods: BILLING_PERIODS_PER_YEAR })} />
                {founding ? <Row k={t("Founding offer")} v={t("{price} per 4 weeks for your first {months} months", { price: gbp(plan.introPence!), months: FOUNDING_OFFER_MONTHS })} /> : null}
                <Row k={t("Then")} v={t("{price} per 4 weeks · {annual} a year", { price: gbp(plan.standardPence), annual: gbp(plan.standardPence * BILLING_PERIODS_PER_YEAR) })} />
              </>
            ) : null}
            <Row k={t("Cancel")} v={t("According to our terms and your statutory consumer rights")} />
          </dl>
          <div className="space-y-3">
            <CheckBox name="consent" error={errors.consent}>
              {t("The person receiving visits knows about and agrees to them, or I am booking for myself.")} <span className="text-lime-600">*</span>
            </CheckBox>
            <CheckBox name="terms" error={errors.terms}>
              <Rich
                newTab
                text={
                  recurring
                    ? t("I accept the [terms](/legal/terms-and-conditions) and [cancellation policy](/legal/cancellation-policy), and understand this plan renews every 4 weeks until cancelled.")
                    : t("I accept the [terms](/legal/terms-and-conditions) and [cancellation policy](/legal/cancellation-policy).")
                }
                linkClassName="font-semibold underline"
              />{" "}
              <span className="text-lime-600">*</span>
            </CheckBox>
            <CheckBox name="marketing">{t("Send me occasional AngelCheck news (optional).")}</CheckBox>
          </div>
          {status === "error" ? <p role="alert" className="rounded-2xl bg-[#d2373c]/10 px-4 py-3 text-[14px] font-medium text-[#a3242a]">{message}</p> : null}
          <p className="flex items-center gap-2 text-[13px] text-navy-900/70"><Icon name="lockHeart" size={16} /> {t("You’ll pay on Stripe’s secure checkout. AngelCheck never sees your card details.")}</p>
        </section>

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-navy-900/8 pt-6">
          {step > 1 ? (
            <button type="button" onClick={() => go(step - 1)} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[14.5px] font-semibold text-navy-800 hover:bg-mist">
              <Icon name="arrowLeft" size={18} /> {t("Back")}
            </button>
          ) : <span />}
          <LiquidButton
            key={step === 3 ? "pay" : "next"}
            type="submit"
            disabled={status === "sending"}
            size="lg"
            variant={step === 3 ? "lime" : "navy"}
            icon={step === 3 ? "card" : "arrowRight"}
            iconClassName={step === 3 ? undefined : "text-lime-400"}
            iconNode={status === "sending" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : undefined}
          >
            {step === 3 ? (status === "sending" ? text.sendingText : fill(text.payButton, { amount: gbp(today) })) : text.continueButton}
          </LiquidButton>
        </div>
      </form>

      {/* Order summary */}
      <aside className="h-fit space-y-3 lg:sticky lg:top-28">
        <div className="rounded-[1.75rem] bg-navy-900 p-6 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">{text.orderTitle}</p>
          <p className="mt-3 font-display text-[22px]">{plan.name}</p>
          <p className="text-[14px] text-white/60">{plan.allowance}</p>
          <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-5">
            <span className="text-[14px] text-white/70">{text.dueToday}</span>
            <span className="font-display text-[34px] font-semibold text-lime-400">{gbp(today)}</span>
          </div>
          {recurring ? (
            <p className="mt-2 text-[12.5px] text-white/55">
              {founding
                ? t("{intro} every 4 weeks for {months} months, then {price}. Cancel any time under our terms.", { intro: gbp(plan.introPence!), months: FOUNDING_OFFER_MONTHS, price: gbp(plan.standardPence) })
                : t("{price} every 4 weeks. Cancel any time under our terms.", { price: gbp(plan.standardPence) })}
            </p>
          ) : (
            <p className="mt-2 text-[12.5px] text-white/55">{text.singlePayment}</p>
          )}
          {founding ? <p className="mt-4 rounded-xl bg-lime-500 px-3 py-2 text-[12.5px] font-semibold text-navy-900">{t("Founding customer price · {remaining} places left", { remaining: foundingRemaining })}</p> : null}
        </div>
        <div className="rounded-[1.5rem] bg-lime-500 p-5 text-[13.5px] text-navy-900">
          <p className="font-semibold">{text.afterTitle}</p>
          <p className="mt-1 text-navy-900/80"><Rich text={text.afterText} /></p>
        </div>
        <p className="px-2 text-[12.5px] text-navy-900/65"><Rich text={text.emergencyNote} linkClassName="font-semibold" /></p>
      </aside>
    </div>
  );
}

function Row({ k, v, change }: { k: string; v: string; change?: () => void }) {
  const t = useT();
  return (
    <div className={cx("relative grid gap-1 py-3.5 sm:grid-cols-[140px_1fr]", change && "pe-20")}>
      <dt className="text-[12px] font-semibold uppercase tracking-[0.1em] text-navy-700/70">{k}</dt>
      <dd className="whitespace-pre-line break-words text-[15px] text-navy-900">{v}</dd>
      {change ? (
        <button type="button" onClick={change} aria-label={`${t("Change")}: ${k}`} className="absolute end-0 top-1 min-h-11 cursor-pointer text-[14px] font-semibold text-navy-800 underline">
          {t("Change")}
        </button>
      ) : null}
    </div>
  );
}

function CheckBox({ name, error, children }: { name: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name={name} className="peer sr-only" />
        <span aria-hidden className={cx("mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-navy-800/30 bg-white text-transparent transition peer-checked:border-lime-500 peer-checked:bg-lime-500 peer-checked:text-navy-900 peer-focus-visible:ring-4 peer-focus-visible:ring-lime-400/50", error && "border-[#d2373c]")}>
          <Icon name="tick" size={15} strokeWidth={2.4} />
        </span>
        <span className="text-[14px] leading-relaxed text-navy-900/75">{children}</span>
      </label>
      {error ? <p className="mt-1.5 ps-9 text-[13px] font-medium text-[#d2373c]">{error}</p> : null}
    </div>
  );
}
