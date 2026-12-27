import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/AppIcon";
import { Chat, type Bubble } from "@/components/app/Chat";
import { ChatList } from "@/components/app/ChatList";
import { Live } from "@/components/app/client";
import { Avatar, Top } from "@/components/app/kit";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { messages, reads, users } from "@/lib/app/store";
import { ago, clock, friendlyDay } from "@/lib/app/time";
import { mini, personFor, threadsFor } from "@/lib/app/visits";
import { firstName } from "@/lib/app/words";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Chat"));

export default async function ChatPage({ params }: PageProps<"/connect/messages/[id]">) {
  const t = await getAppT();
  const me = await requireUser();
  const { id } = await params;
  const found = await personFor(me, id);
  if (!found) notFound();
  const [newest, seen] = await Promise.all([messages.list({ eq: { person_id: id }, order: ["created_at", "desc"], limit: 150 }), reads.list({ eq: { person_id: id } })]);
  const rows = newest.reverse();
  const who = await users.list({ in: { id: [...new Set([...rows.map((m) => m.from_id), ...seen.map((r) => r.user_id)].filter((x): x is string => !!x))] } });
  // "Read" means by someone on the other side: a relative opening the family's chat doesn't mean the visitor has seen it.
  const readTo = seen.filter((r) => { const u = who.find((x) => x.id === r.user_id); return u && u.role !== me.role; }).map((r) => r.read_at).sort().at(-1) ?? "";
  const bubbles: Bubble[] = rows.map((m) => {
    const u = who.find((x) => x.id === m.from_id);
    const role = u?.role === "office" ? t("AngelCheck team") : u?.role === "staff" ? t("Visitor") : t("Family");
    return { id: m.id, text: m.text, mine: m.from_id === me.id, read: m.from_id === me.id && Date.parse(m.created_at) <= Date.parse(readTo), day: friendlyDay(m.created_at, t), time: clock(m.created_at), who: u ? mini(u) : null, role };
  });
  const first = firstName(found.person.name);
  const ideas = me.role === "client" ? [t("How is everything going?"), t("Please ask them to call me"), t("Thank you so much!")] : [t("I’m on my way"), t("Everything is going well"), t("Thank you for letting me know")];
  const chat = (
    <main className="flex h-svh flex-col">
      <Live every={6} />
      <header className="cx-top flex items-center gap-3 px-[1.15rem] pb-3">
        <Link href="/connect/messages" aria-label={t("Back")} className="glass tap lg:[.cx-office_&]:hidden inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg"><AppIcon name="chevronLeft" size={22} className="icon-directional" /></Link>
        <Avatar who={found.person} size={44} />
        <div className="min-w-0"><h1 className="truncate text-[18px] font-semibold leading-tight text-fg">{t("{name}’s chat", { name: first })}</h1><p className="truncate text-[13.5px] text-fg/65">{t("Family, visitor and the AngelCheck team")}</p></div>
      </header>
      <Chat personId={id} bubbles={bubbles} ideas={ideas} />
    </main>
  );
  if (me.role !== "office") return chat;
  const threads = (await threadsFor(me)).filter((x) => x.last);
  return (
    <div className="cx-chats">
      <aside aria-label="Chats" className="hidden lg:block lg:pt-[1.1rem]">
        <Top title={t("Messages")} />
        {threads.length ? <ChatList family={false} current={id} list={threads.map((x) => ({ ...x, when: ago(x.last!.at, t) }))} /> : null}
      </aside>
      {chat}
    </div>
  );
}
