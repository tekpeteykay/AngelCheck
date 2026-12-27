import Link from "next/link";
import { notices, type AppUser } from "@/lib/app/store";
import { dayPart, greeting } from "@/lib/app/time";
import { firstName } from "@/lib/app/words";
import { Bell } from "./Bell";
import { Avatar } from "./kit";
import { Sky } from "./Sky";
import { getAppT } from "@/lib/app/auth";

export async function HomeTop({ me, line }: { me: AppUser; line: string }) {
  const t = await getAppT();
  const unread = await notices.list({ eq: { user_id: me.id, read_at: null }, order: ["created_at", "desc"], limit: 20 });
  const fresh = unread.length;
  return (
    <header className="cx-top flex items-center gap-3 pb-5">
      <Link href="/connect/you" aria-label={t("You")} className="tap relative shrink-0"><Sky part={dayPart()} /><Avatar who={me} size={50} className="relative ring-2 ring-white dark:ring-rim" /></Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] font-semibold leading-tight text-fg">{t("{greeting}, {name}", { greeting: greeting(t), name: firstName(me.name) })}</h1>
        <p className="text-[14.5px] text-fg/65">{line}</p>
      </div>
      <Link href="/connect/notices" data-guide="bell" aria-label={fresh ? t("Notifications, {n} new", { n: fresh }) : t("Notifications")} className="glass tap relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-fg">
        <Bell newest={unread[0]?.id} />
        {fresh ? <span className="absolute end-0 top-0 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white dark:border-rim bg-[#c22f35] px-1 text-[11px] font-bold text-white">{fresh > 9 ? "9+" : fresh}</span> : null}
      </Link>
    </header>
  );
}
