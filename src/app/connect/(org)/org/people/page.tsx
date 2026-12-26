import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/AppIcon";
import { Avatar, Empty } from "@/components/app/kit";
import { ReferralStatus } from "@/components/app/org/Status";
import { orgView, referralsOf } from "@/lib/app/orgs";
import type { Referral } from "@/lib/app/store";
import { dayMonth } from "@/lib/app/time";

export const metadata: Metadata = { title: "People" };

export default async function OrgPeople({ searchParams }: PageProps<"/connect/org/people">) {
  const view = await orgView();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().toLowerCase();
  const all = await referralsOf(view);
  const hit = all.filter((r) => !q || [r.details.name, r.details.own_ref, r.ref].some((x) => x.toLowerCase().includes(q)));
  const order: Referral["status"][] = ["new", "accepted", "declined", "ended"];
  const heads = { new: "Waiting for us", accepted: "Having visits", declined: "Not taken on", ended: "Ended" };
  return (
    <main className="cx-page cx-top cx-in space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-[30px] font-semibold text-fg">People you’ve referred</h1><Link href="/connect/org/refer" className="btn btn-sm btn-lime"><AppIcon name="plus" size={18} /> Refer someone</Link></header>
      {all.length ? (
        <form className="relative max-w-md"><input type="search" name="q" aria-label="Search by name or reference" placeholder="Search by name or reference" defaultValue={q} className="field !pl-12" /><AppIcon name="search" size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg/60" /></form>
      ) : null}
      {hit.length ? order.map((s) => {
        const list = hit.filter((r) => r.status === s);
        return list.length ? (
          <section key={s}>
            <h2 className="mb-3 px-1 text-[20px] font-semibold text-fg">{heads[s]}</h2>
            <div className="tray grid gap-2 md:grid-cols-2">
              {list.map((r) => (
                <Link key={r.id} href={`/connect/org/people/${r.id}`} data-guide="person" className="leaf tap flex min-w-0 items-center gap-3.5 p-3.5">
                  <Avatar who={{ id: r.id.slice(-4), name: r.details.name, photo: null }} size={50} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-[17px] font-semibold text-fg">{r.details.name}</span>
                    <span className="block text-[14.5px] text-fg/70">{[r.details.own_ref, `referred ${dayMonth(r.created_at)}`].filter(Boolean).join(", ")}</span>
                    <span className="mt-2 flex flex-wrap gap-1.5"><ReferralStatus status={r.status} />{!r.agreement.share && r.status !== "declined" ? <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-well-2 px-3 text-[13px] font-semibold text-fg"><AppIcon name="lockHeart" size={15} /> Keeps visits private</span> : null}</span>
                  </span>
                  <AppIcon name="chevronRight" size={19} className="text-fg/50" />
                </Link>
              ))}
            </div>
          </section>
        ) : null;
      }) : <Empty icon="people" title={q ? "Nobody found" : "Nobody here yet"} text={q ? "Try a different name or reference." : "People you refer to us show here, with how their visits are going."} />}
    </main>
  );
}
