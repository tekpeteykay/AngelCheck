import Link from "next/link";
import { AppIcon } from "@/components/app/AppIcon";
import { Empty, Top } from "@/components/app/kit";
import { MarkNoticesRead } from "@/components/app/MarkNoticesRead";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { notices } from "@/lib/app/store";
import { ago } from "@/lib/app/time";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Notifications"));

export default async function Notices() {
  const t = await getAppT();
  const me = await requireUser();
  const list = await notices.list({ eq: { user_id: me.id }, order: ["created_at", "desc"], limit: 60 });
  return (
    <main className="cx-page">
      <Top title={t("Notifications")} back="/connect" />
      {list.some((n) => !n.read_at) ? <MarkNoticesRead /> : null}
      {list.length ? (
        <div className="cx-in tray space-y-2">
          {list.map((n) => (
            <Link key={n.id} data-guide="notice" href={n.url} className="leaf tap flex items-start gap-3.5 p-4">
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${n.icon === "alert" ? "bg-bad-soft text-bad" : n.read_at ? "bg-well text-accent" : "bg-lime-500 text-navy-900"}`}><AppIcon name={n.icon} size={21} /></span>
              <span className="min-w-0 flex-1">
                <span dir="auto" className="block font-display text-[16px] rtl:text-right font-semibold leading-snug text-fg">{n.title}</span>
                <span dir="auto" className="mt-0.5 block text-[14.5px] rtl:text-right leading-snug text-fg/70">{n.body}</span>
                <span className="mt-1 block text-[13px] text-fg/55">{ago(n.created_at, t)}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : <Empty icon="bell" title={t("All quiet")} text={t("We’ll tell you here when something happens with a visit.")} />}
    </main>
  );
}
