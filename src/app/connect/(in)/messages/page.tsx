import type { Metadata } from "next";
import Link from "next/link";
import { Live } from "@/components/app/client";
import { Avatar, Empty, Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { ago } from "@/lib/app/time";
import { threadsFor } from "@/lib/app/visits";

export const metadata: Metadata = { title: "Messages" };

export default async function Messages() {
  const me = await requireUser();
  const threads = (await threadsFor(me)).filter((t) => me.role !== "office" || t.last);
  return (
    <main className="cx-page">
      <Live every={20} />
      <Top title="Messages" />
      {threads.length ? (
        <div className="cx-in tray space-y-2">
          {threads.map((t) => (
            <Link key={t.person.id} href={`/connect/messages/${t.person.id}`} className="leaf tap flex items-center gap-3.5 p-3.5">
              <Avatar who={t.person} size={56} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2"><span className="truncate font-display text-[17px] font-semibold text-navy-900">{me.role === "client" ? `${t.person.first}’s chat` : t.person.name}</span>{t.last ? <span className="shrink-0 text-[13px] text-navy-900/55">{ago(t.last.at)}</span> : null}</span>
                <span className="mt-0.5 flex items-center justify-between gap-3"><span className={`truncate text-[15px] ${t.unread ? "font-semibold text-navy-900" : "text-navy-900/65"}`}>{t.last ? `${t.last.mine ? "You: " : ""}${t.last.text}` : "Say hello to your visitor and our team"}</span>{t.unread ? <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-lime-500 px-1.5 text-[13px] font-bold text-navy-900">{t.unread}</span> : null}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <Empty icon="chat" title="No messages yet" text={me.role === "client" ? "Add someone first. Then you can chat with their visitor and our team here." : "Messages from families will show here."} />
      )}
    </main>
  );
}
