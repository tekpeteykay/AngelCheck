"use client";

import Link from "next/link";
import { useState } from "react";
import { checkCoverage, type CoverageResult } from "@/lib/coverage";
import { coverageAreas } from "@/lib/content";
import { Icon } from "./Icon";
import { InterestForm } from "./forms/InterestForm";
import { cx } from "./ui";

export function CoverageChecker({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const [result, setResult] = useState<CoverageResult | null>(initial ? checkCoverage(initial) : null);

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setResult(checkCoverage(value));
        }}
        className="flex flex-col gap-2 rounded-[1.4rem] bg-white/8 p-2 sm:flex-row sm:rounded-full"
      >
        <label htmlFor="coverage-input" className="sr-only">
          Postcode or town
        </label>
        <div className="flex flex-1 items-center gap-3 px-4">
          <Icon name="pin" className="shrink-0 text-lime-400" />
          <input
            id="coverage-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Enter a postcode or town, e.g. DY8 or Solihull"
            autoComplete="postal-code"
            className="h-12 w-full bg-transparent text-white placeholder:text-white/50 focus:outline-none"
          />
        </div>
        <button type="submit" className="h-12 rounded-full bg-lime-500 px-7 font-semibold text-navy-900 transition hover:bg-lime-400">
          Check availability
        </button>
      </form>

      <div className="mt-5 flex flex-wrap gap-2">
        {coverageAreas.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => {
              setValue(a);
              setResult(checkCoverage(a));
            }}
            className={cx(
              "rounded-full border px-4 py-2 text-[13.5px] font-medium transition",
              result && result.status === "covered" && result.area === a
                ? "border-lime-500 bg-lime-500 text-navy-900"
                : "border-white/20 text-white/80 hover:border-lime-400 hover:text-white",
            )}
          >
            {a}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-6">
        {result?.status === "covered" ? (
          <div className="rounded-[1.4rem] bg-lime-500 p-6 text-navy-900">
            <p className="font-display text-[21px] font-medium">Good news — {result.district} is in our planned {result.area} coverage.</p>
            <p className="mt-2 text-[14.5px] text-navy-900/75">
              Coverage is subject to phased staffing, so we’ll confirm availability with you before anything is booked.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href={`/arrange-a-visit?area=${encodeURIComponent(value)}`} className="rounded-full bg-navy-900 px-5 py-3 text-[14px] font-semibold text-white">
                Arrange a Visit
              </Link>
              <Link href="/welfare-checks#request" className="rounded-full bg-white/60 px-5 py-3 text-[14px] font-semibold">
                Request a Welfare Check
              </Link>
            </div>
          </div>
        ) : result?.status === "not-covered" ? (
          <div className="rounded-[1.4rem] border border-white/15 bg-white/5 p-6 text-white">
            <p className="font-display text-[21px] font-medium">We’re not in {result.district} yet.</p>
            <p className="mt-2 text-[14.5px] text-white/70">Starting locally. Thinking nationally. Register your interest and we’ll let you know as we grow.</p>
            <div className="mt-4">
              <InterestForm kind="coverage-interest" area={result.district} />
            </div>
          </div>
        ) : result?.status === "invalid" ? (
          <p className="rounded-2xl bg-white/10 px-4 py-3 text-[14px] text-white/80">
            Please enter a UK postcode (e.g. B63 or DY1 4AB) or one of the towns above.
          </p>
        ) : null}
      </div>
    </div>
  );
}
