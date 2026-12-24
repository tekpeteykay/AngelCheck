import { getCms } from "@/lib/i18n/site";
import { Icon } from "./Icon";
import { Rich } from "./Rich";
import { cx } from "./ui";

export async function EmergencyBanner({ compact = false, tone = "lime" }: { compact?: boolean; tone?: "lime" | "navy" }) {
  const cms = await getCms();
  if (cms.hidden["settings.emergency"]) return null;
  const e = cms.c.settings.emergency;
  return (
    <div
      role="note"
      aria-label={e.title}
      className={cx("flex gap-4 rounded-[1.5rem] p-5 sm:p-6", tone === "lime" ? "bg-lime-500 text-navy-900" : "bg-navy-800 text-white")}
    >
      <span className={cx("mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone === "lime" ? "bg-navy-900 text-lime-400" : "bg-lime-500 text-navy-900")}>
        <Icon name="alert" size={20} />
      </span>
      <div>
        <p className="font-display text-[17px] font-semibold">{e.title}</p>
        <p className={cx("mt-1.5 leading-relaxed", compact ? "text-[14px]" : "text-[15px]", tone === "lime" ? "text-navy-900/85" : "text-white/80")}>
          <Rich text={compact ? e.short : e.full} />
        </p>
      </div>
    </div>
  );
}

export async function ScopeNote({ tone = "light" }: { tone?: "light" | "dark" }) {
  const cms = await getCms();
  const s = cms.c.settings.scope;
  if (!s.text || cms.hidden["settings.scope"]) return null;
  return (
    <div className={cx("rounded-[1.5rem] border p-5 sm:p-6", tone === "light" ? "border-navy-800/10 bg-white/70" : "border-white/15 bg-white/5 text-white")}>
      <p className={cx("text-[11px] font-semibold uppercase tracking-[0.16em]", tone === "light" ? "text-navy-700" : "text-lime-400")}>{s.title}</p>
      <p className={cx("mt-2 text-[15px] leading-relaxed", tone === "light" ? "text-navy-900/75" : "text-white/80")}>
        <Rich text={s.text} />
      </p>
    </div>
  );
}
