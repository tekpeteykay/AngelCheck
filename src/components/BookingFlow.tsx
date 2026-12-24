"use client";

import { isValidPhoneNumber } from "libphonenumber-js";
import { useCallback, useMemo, useRef, useState } from "react";
import type { Plan } from "@/lib/pricing";
import { BILLING_PERIODS_PER_YEAR, FOUNDING_OFFER_MONTHS, gbp } from "@/lib/pricing";
import type { Content } from "@/lib/cms/defaults";
import { fill } from "@/lib/cms/merge";
import { checkCoverage, checkVisitPostcode, fullPostcode, type CoverageArea } from "@/lib/coverage";
import { localePath } from "@/lib/i18n/config";
import { EMAIL_RE } from "@/lib/validation";
import { AddressFinder } from "./forms/AddressFinder";
import type { Values } from "./forms/draft";
import { CountrySelect } from "./forms/FormKit";
import { useFormText } from "./forms/FormText";
import { resetHumanChecks } from "./forms/HumanCheck";
import { PhoneField } from "./forms/PhoneField";
import { PostcodeLookup, type PostcodeInfo } from "./forms/PostcodeLookup";
import { Choices, Talk, type Ask } from "./forms/Talk";
import { firstWord } from "./forms/useTalk";
import { Icon } from "./Icon";
import { useLang, useT } from "./Language";
import { Rich } from "./Rich";
import { cx } from "./ui";

type Tab = "subscription" | "international" | "one-off";
const PAGE_LOADED = typeof window === "undefined" ? 0 : Date.now();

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
  const relationships = useFormText().options.relationships.filter((r) => r.value !== "organisation");
  const ask = useFormText().ask;
  const tabs: { key: Tab; label: string }[] = [
    { key: "subscription", label: text.tabPlans },
    { key: "international", label: text.tabInternational },
    { key: "one-off", label: text.tabOneOff },
  ];
  const initial = plans.find((p) => p.id === initialPlan) ?? plans.find((p) => p.highlight && p.kind === "subscription") ?? plans[0];
  const [planId, setPlanId] = useState(initial.id);
  const [tab, setTab] = useState<Tab>(initial.kind);
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  const [relationship, setRelationship] = useState("");
  const [postcode, setPostcode] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [town, setTown] = useState("");
  const [county, setCounty] = useState("");
  // Free postcode lookup fills the town and county once a real postcode is chosen.
  const kept = useRef(""); // a postcode brought back with its own town, which the lookup must not replace
  const onPostcodeFound = useCallback((p: PostcodeInfo) => {
    setPostcode(p.postcode);
    if (fullPostcode(kept.current) === p.postcode) return;
    if (p.town) setTown(p.town);
    setCounty(p.county);
  }, []);
  // With address search on, people search first and only see the boxes once they pick or choose to type it.
  const [addressMode, setAddressMode] = useState<"search" | "fields">(addressSearch ? "search" : "fields");

  const plan = plans.find((p) => p.id === planId)!;
  const founding = foundingRemaining > 0 && !!plan.introPence;
  const today = founding ? plan.introPence! : plan.standardPence;
  const recurring = plan.kind !== "one-off";
  const coverage = useMemo(() => (postcode.trim().length >= 2 ? checkCoverage(postcode, areas) : null), [postcode, areas]);
  // While typing, "DY1" is enough to say we cover the area. To book, it must be the whole postcode.
  const visitArea = useMemo(() => checkVisitPostcode(postcode, areas), [postcode, areas]);
  const minDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const restore = (v: Values) => {
    const p = plans.find((x) => x.id === v.plan_radio);
    if (p) {
      setPlanId(p.id);
      setTab(p.kind);
    }
    kept.current = v.town ? v.postcode ?? "" : "";
    setRelationship(v.relationship ?? "");
    setPostcode(v.postcode ?? "");
    setAddressLine(v.address_line ?? "");
    setTown(v.town ?? "");
    setCounty(v.county ?? "");
    if (v.postcode || v.address_line) setAddressMode("fields");
  };

  async function send(f: HTMLFormElement): Promise<true | Values> {
    const data: Record<string, unknown> = { _started: PAGE_LOADED, plan_id: planId };
    for (const [k, val] of new FormData(f).entries()) data[k] = typeof val === "string" ? val : "";
    f.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((c) => (data[c.name] = c.checked));
    if (relationship === "myself") data.person_name = "";
    setStatus("sending");
    try {
      const res = await fetch("/api/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, _lang: lang }) });
      const json = await res.json();
      resetHumanChecks();
      if (!res.ok || !json.ok) {
        setStatus("error");
        // The server answers in English.
        setMessage(t(json.error || "Something went wrong. Please try again."));
        return Object.fromEntries(Object.entries<string>(json.errors || {}).map(([k, v]) => [k, t(v)]));
      }
      // The answers stay saved until the payment goes through, in case they come back from the payment page.
      window.location.href = localePath(json.redirect, lang);
    } catch {
      setStatus("error");
      setMessage(t("We couldn’t reach the server. Please check your connection and try again."));
    }
    return {};
  }

  const err = (e: Values, n: string) => (e[n] ? <p className="mt-1.5 text-[13px] font-medium text-[#d2373c]">{e[n]}</p> : null);
  const label = (words: string, req = true) => (
    <span className="mb-2 block text-[13.5px] font-semibold text-navy-900">
      {words}
      {req ? <span className="text-lime-600"> *</span> : <span className="font-normal text-navy-900/65"> {t("(optional)")}</span>}
    </span>
  );
  const date = (d: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");

  const steps = (v: Values): Ask[] => [
    {
      key: "plan", names: ["plan_id", "plan_radio"], ask: text.chooseTitle, label: t("Service"), button: text.continueButton,
      said: () => `${plan.name}\n${plan.allowance}`,
      body: (e) => (
        <>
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
          {err(e, "plan_id")}
          <p className="mt-5 text-[13.5px] text-navy-900/70">
            <Rich text={t("Need a welfare check? Those are screened first, so please [request one here](/welfare-checks#request).")} linkClassName="font-semibold text-navy-800 underline" />
          </p>
        </>
      ),
    },
    {
      key: "who", names: ["relationship"], auto: true, ask: text.whoTitle,
      said: () => relationships.find((r) => r.value === relationship)?.label ?? "",
      check: (x): Values => (x.relationship ? {} : { relationship: t("Please tell us who the visits are for.") }),
      body: (e) => <Choices name="relationship" label={text.whoTitle} options={relationships} value={relationship} onPick={setRelationship} error={e.relationship} />,
    },
    {
      key: "their-name", names: ["person_name"], ask: ask.theirName, label: t("Visits for"),
      skip: (x) => x.relationship === "myself",
      said: (x) => x.person_name ?? "",
      check: (x): Values => ((x.person_name ?? "").trim().length < 2 ? { person_name: t("Please enter their name.") } : {}),
      body: (e) => <label className="block">{label(t("Their full name"))}<input name="person_name" autoComplete="off" aria-invalid={!!e.person_name} className="field" />{err(e, "person_name")}</label>,
    },
    {
      key: "postcode", names: ["postcode"], ask: ask.postcode, label: t("Postcode"),
      said: () => fullPostcode(postcode) ?? postcode,
      check: (x): Values => {
        const area = checkVisitPostcode(x.postcode ?? "", areas);
        if (area.status === "covered") return {};
        if (area.status === "not-covered") return { postcode: t("{district} is outside our launch areas.", { district: area.district }) };
        return { postcode: addressMode === "search" ? text.addressRequired : t("Please enter a full UK postcode.") };
      },
      body: (e) => (
        <>
          {addressMode === "search" ? (
            <>
              <AddressFinder
                text={text}
                invalid={!!e.postcode}
                onPick={(a) => {
                  kept.current = a.postcode;
                  setAddressLine(a.line1);
                  setTown(a.town);
                  setPostcode(a.postcode);
                  setAddressMode("fields");
                }}
                onManual={() => setAddressMode("fields")}
              />
              {err(e, "postcode")}
            </>
          ) : null}
          <div hidden={addressMode === "search"}>
            <PostcodeLookup
              value={postcode}
              onChange={(x) => {
                kept.current = "";
                setPostcode(x);
              }}
              onFound={onPostcodeFound}
              hint={text.postcodeHint}
              notFound={text.postcodeNotFound}
              invalid={!!e.postcode}
              label={label(t("Postcode"))}
              below={
                coverage?.status === "not-covered" ? (
                  <p className="mt-1.5 text-[13px] font-medium leading-snug text-[#d2373c]">
                    <Rich
                      text={t("{district} is outside our launch areas: {areas}. [Register interest](/contact?area={district}#coverage) and we’ll tell you when we reach you.", { district: coverage.district, areas: areas.map((a) => a.name).join(", ") })}
                      linkClassName="underline"
                    />
                  </p>
                ) : e.postcode ? (
                  err(e, "postcode")
                ) : visitArea.status === "covered" && coverage?.status === "covered" ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-lime-600"><Icon name="tick" size={14} /> {t("In our {area} coverage area", { area: coverage.area })}</p>
                ) : undefined
              }
            />
            {addressSearch ? (
              <button type="button" onClick={() => setAddressMode("search")} className="mt-2 min-h-11 cursor-pointer text-[14px] font-semibold text-navy-800 underline">
                {text.addressSearchAgain}
              </button>
            ) : null}
          </div>
        </>
      ),
    },
    {
      key: "address", names: ["address_line", "town", "county"], ask: ask.address, label: t("Visit address"),
      said: (x) => [x.address_line, x.town, x.county].filter(Boolean).join("\n"),
      check: (x): Values => ({
        ...((x.address_line ?? "").trim().length < 3 ? { address_line: t("Please enter the visit address.") } : {}),
        ...((x.town ?? "").trim().length < 2 ? { town: t("Please enter the town.") } : {}),
      }),
      body: (e) => (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block sm:col-span-2">{label(t("House number and street"))}<input name="address_line" autoComplete="address-line1" placeholder={t("e.g. 14 High Street")} value={addressLine} onChange={(x) => setAddressLine(x.target.value)} aria-invalid={!!e.address_line} className="field" />{err(e, "address_line")}</label>
          <label className="block">{label(t("Town"))}<input name="town" autoComplete="address-level2" value={town} onChange={(x) => setTown(x.target.value)} aria-invalid={!!e.town} className="field" />{err(e, "town")}</label>
          <label className="block">{label(text.countyLabel, false)}<input name="county" autoComplete="address-level1" value={county} onChange={(x) => setCounty(x.target.value)} className="field" /></label>
        </div>
      ),
    },
    {
      key: "start", names: ["start_date", "notes"], optional: true, ask: ask.start,
      said: (x) => [date(x.start_date), x.notes].filter(Boolean).join("\n"),
      check: (x): Values => (x.start_date && x.start_date < minDate ? { start_date: t("Please choose a date from today onwards.") } : {}),
      body: (e) => (
        <div className="space-y-5">
          <label className="block">{label(t("Preferred start date"), false)}<input name="start_date" type="date" min={minDate} aria-invalid={!!e.start_date} className="field" />{err(e, "start_date")}</label>
          <label className="block">
            {label(t("Anything we should know?"), false)}
            <textarea name="notes" rows={3} placeholder={t("Preferred days, interests, access notes. Please no medical details.")} className="field resize-y" />
          </label>
        </div>
      ),
    },
    {
      key: "name", names: ["full_name", "country"], ask: ask.yourName, note: text.detailsText, label: text.detailsTitle,
      said: (x) => [x.full_name, x.country && t(x.country)].filter(Boolean).join("\n"),
      check: (x): Values => ((x.full_name ?? "").trim().length < 2 ? { full_name: t("Please enter your full name.") } : {}),
      body: (e) => (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block">{label(t("Full name"))}<input name="full_name" autoComplete="name" aria-invalid={!!e.full_name} className="field" />{err(e, "full_name")}</label>
          <div><label htmlFor="country">{label(t("Your country"))}</label><CountrySelect /></div>
        </div>
      ),
    },
    {
      key: "reach", names: ["email", "phone"], ask: fill(ask.reach, { name: firstWord(v.full_name) }), label: t("Email"),
      said: (x) => [x.email, x.phone].filter(Boolean).join("\n"),
      check: (x): Values => ({
        ...(EMAIL_RE.test((x.email ?? "").trim()) ? {} : { email: t("Please enter a valid email address.") }),
        ...(!x.phone ? { phone: t("Please enter a phone number.") } : isValidPhoneNumber(x.phone) ? {} : { phone: t("That phone number isn’t valid. Check the number of digits.") }),
      }),
      body: (e) => (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block">{label(t("Email"))}<input name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!e.email} className="field" />{err(e, "email")}</label>
          <div>{label(t("Phone"))}<PhoneField error={e.phone} required /></div>
        </div>
      ),
    },
    {
      key: "review", names: ["consent", "terms"], ask: text.reviewTitle, note: ask.reviewText,
      body: (errors) => (
        <div className="space-y-5">
          <dl className="divide-y divide-navy-900/8 rounded-[1.3rem] border-[1.5px] border-navy-900/8 px-5">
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
          <p className="flex items-center gap-2 text-[13px] text-navy-900/70"><Icon name="lockHeart" size={16} /> {t("You’ll pay on Stripe’s secure checkout. AngelCheck never sees your card details.")}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
      <Talk
        id="book"
        steps={steps}
        prefer={initialPlan && plans.some((p) => p.id === initialPlan) ? { plan_radio: initialPlan } : undefined}
        onRestore={restore}
        send={send}
        sending={status === "sending"}
        submit={status === "sending" ? text.sendingText : fill(text.payButton, { amount: gbp(today) })}
        submitIcon="card"
        status={status === "error" ? <p role="alert" className="rounded-2xl bg-[#d2373c]/10 px-4 py-3 text-[14px] font-medium text-[#a3242a]">{message}</p> : null}
        className="rounded-[1.75rem] bg-white p-5 sm:p-8"
      />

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

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="grid gap-1 py-3.5 sm:grid-cols-[140px_1fr]">
      <dt className="text-[12px] font-semibold uppercase tracking-[0.1em] text-navy-700/70">{k}</dt>
      <dd className="text-[15px] text-navy-900">{v}</dd>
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
