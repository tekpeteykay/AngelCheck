import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/AppIcon";
import { Empty, Top } from "@/components/app/kit";
import { LookButton } from "@/components/app/org/OfficeOrg";
import { requireUser } from "@/lib/app/auth";
import { allOrgs, waitingReferrals } from "@/lib/app/orgs";
import { count, orgKinds } from "@/lib/app/org-words";
import { referrals } from "@/lib/app/store";

export const metadata: Metadata = { title: "Organisations" };

export default async function Orgs() {
  await requireUser("office");
  const [list, waiting] = await Promise.all([allOrgs(), waitingReferrals()]);
  const running = list.length ? await referrals.list({ eq: { status: "accepted" } }) : [];
  return (
    <main className="cx-page cx-page-wide">
      <Top title="Organisations" back="/connect/team" right={<Link href="/connect/orgs/new" data-guide="add" className="btn btn-sm btn-lime"><AppIcon name="plus" size={18} /> Add</Link>} />
      <div className="cx-in space-y-4">
        {list.length ? (
          <div className="tray cx-many space-y-2">
            {list.map((o) => {
              const n = waiting.filter((r) => r.org_id === o.id).length;
              return (
                <Link key={o.id} href={`/connect/orgs/${o.id}`} className={`leaf tap flex items-center gap-3.5 p-4 ${o.active ? "" : "opacity-60"}`}>
                  <span className="min-w-0 flex-1"><span className="block font-display text-[17px] font-semibold text-fg">{o.name}</span><span className="mt-0.5 block text-[14.5px] text-fg/70">{o.active ? [orgKinds.find((k) => k.value === o.kind)?.label, `${count(running.filter((r) => r.org_id === o.id).length, "person", "people")} having visits`].join(", ") : "Switched off"}</span></span>
                  {n ? <span className="inline-flex min-h-8 items-center rounded-full bg-warn px-3 text-[13px] font-semibold text-warn-fg">{n} new</span> : null}
                  <AppIcon name="chevronRight" size={19} className="text-fg/50" />
                </Link>
              );
            })}
          </div>
        ) : <Empty icon="people" title="No organisations yet" text="Add a council, charity or housing association, and they can refer people and follow how visits go." />}
        <div className="tray"><LookButton which="demo" row /></div>
      </div>
    </main>
  );
}
