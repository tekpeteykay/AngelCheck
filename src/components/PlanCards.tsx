"use client";

import Link from "@/components/Link";
import { useState } from "react";
import type { Plan } from "@/lib/pricing";
import { BILLING_PERIODS_PER_YEAR, FOUNDING_OFFER_MONTHS, gbp } from "@/lib/pricing";
import { Icon } from "./Icon";
import { useT } from "./Language";
import type { Content } from "@/lib/cms/defaults";
import { fill } from "@/lib/cms/merge";
import { cx } from "./ui";

export function PlanCards({
  plans,
  foundingRemaining,
  allowToggle = true,
  dark = true,
  text,
  foundingLimit,
}: {
  text: Content["plans"]["cards"];
  foundingLimit: number;
  plans: Plan[];
  foundingRemaining: number;
  allowToggle?: boolean;
  dark?: boolean;
}) {
  const t = useT();
  const foundingAvailable = foundingRemaining > 0 && plans.some((p) => p.introPence);
  const [founding, setFounding] = useState(foundingAvailable);

  return (
    <div>
      {allowToggle && foundingAvailable ? (
        <div className="mb-8 flex flex-col items-center gap-3">
          <div role="radiogroup" aria-label={t("Price view")} className={cx("inline-flex rounded-full p-1.5", dark ? "bg-white/10" : "bg-navy-800/8")}>
            {[
              { v: true, l: text.foundingToggle },
              { v: false, l: text.standardToggle },
            ].map((o) => (
              <button
                key={o.l}
                type="button"
                role="radio"
                aria-checked={founding === o.v}
                onClick={() => setFounding(o.v)}
                className={cx(
                  "rounded-full px-5 py-2.5 text-[14px] font-semibold transition",
                  founding === o.v ? "bg-lime-500 text-navy-900" : dark ? "text-white/75 hover:text-white" : "text-navy-900/70",
                )}
              >
                {o.l}
              </button>
            ))}
          </div>
          <p className={cx("text-center text-[13px]", dark ? "text-white/60" : "text-navy-900/70")}>
            {founding
              ? fill(text.foundingNote, { months: FOUNDING_OFFER_MONTHS, limit: foundingLimit, remaining: foundingRemaining })
              : text.standardNote}
          </p>
        </div>
      ) : null}

      <div className={cx("grid gap-4 sm:grid-cols-2", plans.length >= 4 ? "xl:grid-cols-4" : plans.length === 3 ? "lg:grid-cols-3" : "lg:mx-auto lg:max-w-4xl")}>
        {plans.map((p) => {
          const showIntro = founding && foundingAvailable && p.introPence;
          const price = showIntro ? p.introPence! : p.standardPence;
          const hl = p.highlight;
          return (
            <article
              key={p.id}
              className={cx(
                "group relative flex flex-col rounded-[1.6rem] p-6 transition duration-300 hover:-translate-y-1",
                hl ? "bg-lime-500 text-navy-900" : dark ? "bg-white/[0.06] text-white ring-1 ring-white/12" : "bg-white text-navy-900",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={cx(
                    "rounded-full border px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em]",
                    hl ? "border-navy-900/20" : dark ? "border-white/20 text-white/70" : "border-navy-800/15 text-navy-700",
                  )}
                >
                  {hl ? text.popularBadge : p.kind === "international" ? text.internationalBadge : text.planBadge}
                </span>
                <span className={cx("inline-flex h-10 w-10 items-center justify-center rounded-full", hl ? "bg-navy-900 text-lime-400" : "bg-lime-500 text-navy-900")}>
                  <Icon name={p.kind === "international" ? "globe" : "calendarHeart"} size={19} />
                </span>
              </div>
              <h3 className="mt-6 text-[24px] font-medium">{p.name}</h3>
              <p className={cx("mt-1 text-[14px]", hl ? "text-navy-900/75" : dark ? "text-white/65" : "text-navy-900/65")}>{p.allowance}</p>
              <div className="mt-6 flex items-end gap-2">
                <span className="font-display text-[44px] font-semibold leading-none">{gbp(price)}</span>
                <span className={cx("pb-1 text-[13px]", hl ? "text-navy-900/70" : dark ? "text-white/60" : "text-navy-900/65")}>{text.period}</span>
              </div>
              <p className={cx("mt-2 text-[12.5px]", hl ? "text-navy-900/70" : dark ? "text-white/55" : "text-navy-900/65")}>
                {showIntro
                  ? fill(text.thenText, { standard: gbp(p.standardPence), annual: gbp(p.standardPence * BILLING_PERIODS_PER_YEAR) })
                  : fill(text.annualText, { annual: gbp(price * BILLING_PERIODS_PER_YEAR), periods: BILLING_PERIODS_PER_YEAR })}
              </p>
              <ul className="mt-6 space-y-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-[14.5px]">
                    <Icon name="tick" size={17} className={cx("mt-0.5 shrink-0", hl ? "text-navy-900" : "text-lime-500")} />
                    <span className={hl ? "" : dark ? "text-white/85" : ""}>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-7">
                <Link
                  href={`/book?plan=${p.id}`}
                  className={cx(
                    "flex h-12 items-center justify-between rounded-full ps-6 pe-1.5 text-[14.5px] font-semibold transition",
                    hl ? "bg-navy-900 text-white hover:bg-navy-800" : "bg-lime-500 text-navy-900 hover:bg-lime-400",
                  )}
                >
                  {text.button}
                  <span className={cx("inline-flex h-9 w-9 items-center justify-center rounded-full transition group-hover:rotate-45", hl ? "bg-lime-500 text-navy-900" : "bg-navy-900 text-lime-400")}>
                    <Icon name="arrowUpRight" size={17} />
                  </span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
