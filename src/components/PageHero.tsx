import { Media } from "@/components/Media";
import type { ReactNode } from "react";
import { LiquidBackdrop } from "./LiquidBackdrop";
import { Tag, cx } from "./ui";

export function PageHero({
  tag,
  title,
  lead,
  image,
  imageAlt = "",
  children,
  tone = "navy",
}: {
  tag: string;
  title: ReactNode;
  lead?: ReactNode;
  image?: string;
  imageAlt?: string;
  children?: ReactNode;
  tone?: "navy" | "indigo";
}) {
  return (
    <section className="p-2 sm:p-3">
      <div
        className={cx(
          "arc-deco relative isolate overflow-hidden rounded-[1.6rem] px-6 pb-12 pt-32 sm:rounded-[2rem] sm:px-12 sm:pb-16 sm:pt-40 lg:px-16",
          tone === "navy" ? "bg-navy-900" : "bg-indigo-brand",
        )}
      >
        <LiquidBackdrop />
        <div className="grid items-end gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="animate-fade-up">
            <Tag tone="dark">{tag}</Tag>
            <h1 className="mt-6 max-w-[720px] text-balance text-[38px] font-medium leading-[1.08] text-white sm:text-[54px]">{title}</h1>
            {lead ? <p className="mt-6 max-w-[620px] text-[17px] leading-relaxed text-white/75">{lead}</p> : null}
            {children ? <div className="mt-8 flex flex-wrap gap-3">{children}</div> : null}
          </div>
          {image ? (
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.5rem] lg:aspect-[5/4]">
              <Media src={image} alt={imageAlt} priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              <span className="absolute start-4 top-4 h-14 w-14 rounded-full bg-lime-500/90 [mask:radial-gradient(circle_at_center,transparent_38%,#000_40%)]" aria-hidden />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
