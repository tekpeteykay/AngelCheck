"use client";

import { useCallback, useEffect, useRef } from "react";
import { PostcodeLookup, type PostcodeInfo } from "../forms/PostcodeLookup";
import { useT } from "../Language";

const look = {
  input: "field uppercase",
  // Opens inside the card and pushes the rest down, so it never covers the buttons or hides behind them.
  list: "mt-2 max-h-72 overflow-y-auto overscroll-contain rounded-[1.4rem] border border-fg/15 bg-card p-1.5",
  option: "flex min-h-11 cursor-pointer items-center rounded-2xl px-3.5 text-[16px] font-medium text-fg",
  active: "bg-lime-500/25",
  idle: "",
  missing: "mt-1.5 px-1 text-[14px] font-medium leading-snug text-bad",
};

/** The website's postcode box in the app's look: matching postcodes to choose from as people type. */
export function PostcodeBox({ value, onChange, onTown, autoComplete = "off" }: {
  value: string;
  onChange: (postcode: string) => void;
  /** Told the town once a whole postcode is typed or chosen, but not for one that was already in the box. */
  onTown?: (town: string) => void;
  autoComplete?: string;
}) {
  const t = useT();
  const changed = useRef(false);
  const tell = useRef({ onChange, onTown });
  useEffect(() => {
    tell.current = { onChange, onTown };
  });
  // Must stay the same function between renders, or the lookup would be cut short.
  const found = useCallback((p: PostcodeInfo) => {
    if (!changed.current) return;
    tell.current.onChange(p.postcode);
    const town = p.postTown.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase()) || p.town;
    if (town) tell.current.onTown?.(town);
  }, []);
  return (
    <PostcodeLookup
      inputId="f-postcode"
      label={<span className="mb-1.5 block px-1 text-[14.5px] font-semibold text-fg">{t("Postcode")}</span>}
      value={value}
      onChange={(x) => {
        changed.current = true;
        onChange(x);
      }}
      onFound={found}
      notFound={`${t("We can’t find {postcode}.", { postcode: value.trim() })} ${t("Please check it. If it’s a new home and the postcode is right, carry on.")}`}
      autoComplete={autoComplete}
      limit={100}
      look={look}
      raise
    />
  );
}
