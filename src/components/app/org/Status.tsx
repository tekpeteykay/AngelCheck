import type { Referral } from "@/lib/app/store";
import { outcomeLabel, type Outcome } from "@/lib/app/org-report";
import { referralLabel } from "@/lib/app/org-words";
import { cx } from "../../ui";
import { AppIcon } from "../AppIcon";

const pill = "inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold";
export function ReferralStatus({ status }: { status: Referral["status"] }) {
  const look = { new: "bg-warn text-warn-fg", accepted: "bg-ok text-ok-fg", declined: "bg-bad-soft text-bad", ended: "bg-well-2 text-fg" }[status];
  return <span className={cx(pill, look)}><AppIcon name={{ new: "clock", accepted: "heartCheck", declined: "close", ended: "tick" }[status]} size={15} /> {referralLabel[status]}</span>;
}
export function OutcomePill({ o }: { o: Outcome }) {
  const look = { done: "bg-ok text-ok-fg", ahead: "bg-well-2 text-fg", none: "bg-bad-soft text-bad", cancelled: "bg-fg/5 text-fg/75" }[o];
  return <span className={cx(pill, look)}><AppIcon name={{ done: "tick", ahead: "clock", none: "alert", cancelled: "close" }[o]} size={15} /> {outcomeLabel[o]}</span>;
}
