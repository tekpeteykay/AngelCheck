"use client";

import { PhoneField } from "../forms/PhoneField";
import { Sheet } from "./client";
import { useT } from "../Language";

/** The website's phone box in the app's look: a flag and country code, checked as people type. The countries open in a panel. */
export function PhoneBox({ label, hint, name = "phone", ...rest }: { label?: string; hint?: string; name?: string } & Pick<Parameters<typeof PhoneField>[0], "value" | "onValue" | "error" | "autoComplete" | "autoFocus" | "labelledBy">) {
  const t = useT();
  const id = `f-${name}`;
  return (
    <div>
      {label ? <label htmlFor={id} className="mb-1.5 block px-1 text-[14.5px] font-semibold text-fg">{label}</label> : null}
      <PhoneField {...rest} name={name} id={id} menu={(open, close, list) => <Sheet open={open} close={close} title={t("Choose a country")}>{list}</Sheet>} />
      {hint ? <p className="mt-1.5 px-1 text-[13.5px] leading-snug text-fg/60">{hint}</p> : null}
    </div>
  );
}
