"use client";

import Link from "@/components/Link";
import { useEffect } from "react";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { useErrorText } from "@/components/forms/FormText";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useErrorText();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section className="p-2 sm:p-3">
      <div className="arc-deco rounded-[1.6rem] bg-navy-900 px-6 pb-24 pt-40 text-center text-white sm:rounded-[2rem]">
        <Icon name="halo" size={48} className="mx-auto text-lime-400" />
        <h1 className="mt-6 text-[40px] font-medium sm:text-[56px]">{t?.title || "Something went wrong."}</h1>
        <p className="mx-auto mt-4 max-w-lg text-white/70">
          <Rich text={t?.text || "Sorry, this page didn’t load properly. Please try again."} linkClassName="font-semibold text-lime-400 underline" />
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => retry()} className="h-12 rounded-full bg-lime-500 px-7 font-semibold text-navy-900 hover:bg-lime-400">
            {t?.retry || "Try again"}
          </button>
          {t?.home?.text ? (
            <Link href={t.home.href || "/"} className="inline-flex h-12 items-center rounded-full border border-white/25 px-7 font-semibold text-white hover:border-white/60">
              {t.home.text}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
