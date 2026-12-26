import Link from "next/link";
import { Live } from "@/components/app/client";
import { Avatar, Empty, Top } from "@/components/app/kit";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { ago } from "@/lib/app/time";
import { threadsFor } from "@/lib/app/visits";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Messages"));

export default async function Messages() {
  const t = await getAppT();
  const me = await requireUser();
  const threads = (await threadsFor(me)).filter((x) => me.role !== "office" || x.last);
  return (
    <main className="cx-page">
      <Live every={20} />
      <Top title={t("Messages")} />
      {threads.length ? (
        <div className="cx-in tray space-y-2">
          {threads.map((x) => (
            <Link key={x.person.id} data-guide="chat" href={`/connect/messages/${x.person.id}`} className="leaf tap flex items-center gap-3.5 p-3.5">
              <Avatar who={x.person} size={56} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2"><span className="truncate font-display text-[17px] font-semibold text-fg">{me.role === "client" ? t("{name}’s chat", { name: x.person.first }) : x.person.name}</span>{x.last ? <span className="shrink-0 text-[13px] text-fg/55">{ago(x.last.at, t)}</span> : null}</span>
                <span className="mt-0.5 flex items-center justify-between gap-3"><span dir="auto" className={`min-w-0 flex-1 truncate text-[15px] rtl:text-right ${x.unread ? "font-semibold text-fg" : "text-fg/65"}`}>{x.last ? (x.last.mine ? t("You: {message}", { message: x.last.text }) : x.last.text) : t("Say hello to your visitor and our team")}</span>{x.unread ? <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-lime-500 px-1.5 text-[13px] font-bold text-navy-900">{x.unread}</span> : null}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <Empty icon="chat" title={t("No messages yet")} text={me.role === "client" ? t("Add someone first. Then you can chat with their visitor and our team here.") : t("Messages from families will show here.")} />
      )}
    </main>
  );
}
