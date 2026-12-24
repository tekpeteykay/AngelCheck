"use client";

import { Rich } from "./Rich";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { cx } from "./ui";

export function Faq({ items, idPrefix = "faq", startIndex = 0 }: { items: { q: string; a: string }[]; idPrefix?: string; startIndex?: number }) {
  const [open, setOpen] = useState<number | null>(0);
  useEffect(() => {
    const sync = () => {
      const m = window.location.hash.match(new RegExp(`^#${idPrefix}-(\\d+)$`));
      if (m) {
        const n = Number(m[1]) - startIndex;
        if (n >= 0 && n < items.length) {
          setOpen(n);
          document.getElementById(`${idPrefix}-${m[1]}`)?.scrollIntoView({ block: "start" });
        }
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [idPrefix, startIndex, items.length]);
  return (
    <ul className="space-y-3">
      {items.map((f, n) => {
        const isOpen = open === n;
        const id = `${idPrefix}-${n + startIndex}`;
        return (
          <li key={f.q} id={id} className={cx("scroll-mt-32 rounded-[1.4rem] transition-colors", isOpen ? "bg-white shadow-[0_12px_40px_-24px_rgba(8,21,64,0.35)]" : "bg-white/60")}>
            <h3>
              <button
                type="button"
                id={`${id}-button`}
                aria-expanded={isOpen}
                aria-controls={`${id}-panel`}
                onClick={() => setOpen(isOpen ? null : n)}
                className="flex w-full items-center justify-between gap-5 px-6 py-5 text-start"
              >
                <span className="font-display text-[17px] font-medium text-navy-900 sm:text-[18px]">{f.q}</span>
                <span className={cx("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all", isOpen ? "rotate-45 bg-lime-500 text-navy-900" : "bg-navy-800 text-lime-400")}>
                  <Icon name="plus" size={17} />
                </span>
              </button>
            </h3>
            <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-button`} inert={!isOpen} className={cx("grid transition-all duration-300", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="overflow-hidden">
                <p className="px-6 pb-6 text-[15.5px] leading-relaxed text-navy-900/70"><Rich text={f.a} /></p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
