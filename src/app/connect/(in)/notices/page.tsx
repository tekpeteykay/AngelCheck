import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/AppIcon";
import { Empty, Top } from "@/components/app/kit";
import { MarkNoticesRead } from "@/components/app/MarkNoticesRead";
import { requireUser } from "@/lib/app/auth";
import { notices } from "@/lib/app/store";
import { ago } from "@/lib/app/time";

export const metadata: Metadata = { title: "Notifications" };

export default async function Notices() {
  const me = await requireUser();
  const list = await notices.list({ eq: { user_id: me.id }, order: ["created_at", "desc"], limit: 60 });
  return (
    <main className="cx-page">
      <Top title="Notifications" back="/connect" />
      {list.some((n) => !n.read_at) ? <MarkNoticesRead /> : null}
      {list.length ? (
        <div className="cx-in tray space-y-2">
          {list.map((n) => (
            <Link key={n.id} href={n.url} className="leaf tap flex items-start gap-3.5 p-4">
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${n.icon === "alert" ? "bg-[#fde3e3] text-[#8f1d22]" : n.read_at ? "bg-mist text-navy-800" : "bg-lime-500 text-navy-900"}`}><AppIcon name={n.icon} size={21} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[16px] font-semibold leading-snug text-navy-900">{n.title}</span>
                <span className="mt-0.5 block text-[14.5px] leading-snug text-navy-900/70">{n.body}</span>
                <span className="mt-1 block text-[13px] text-navy-900/55">{ago(n.created_at)}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : <Empty icon="bell" title="All quiet" text="We’ll tell you here when something happens with a visit." />}
    </main>
  );
}
