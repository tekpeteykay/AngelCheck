import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/AppIcon";
import { Chat, type Bubble } from "@/components/app/Chat";
import { Live } from "@/components/app/client";
import { Avatar } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { messages, users } from "@/lib/app/store";
import { clock, friendlyDay } from "@/lib/app/time";
import { mini, personFor } from "@/lib/app/visits";
import { firstName } from "@/lib/app/words";

export const metadata: Metadata = { title: "Chat" };

export default async function ChatPage({ params }: PageProps<"/connect/messages/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const found = await personFor(me, id);
  if (!found) notFound();
  const rows = (await messages.list({ eq: { person_id: id }, order: ["created_at", "desc"], limit: 150 })).reverse();
  const who = await users.list({ in: { id: [...new Set(rows.map((m) => m.from_id).filter((x): x is string => !!x))] } });
  const bubbles: Bubble[] = rows.map((m) => {
    const u = who.find((x) => x.id === m.from_id);
    const role = u?.role === "office" ? "AngelCheck team" : u?.role === "staff" ? "Visitor" : "Family";
    return { id: m.id, text: m.text, mine: m.from_id === me.id, day: friendlyDay(m.created_at), time: clock(m.created_at), who: u ? mini(u) : null, role };
  });
  const first = firstName(found.person.name);
  const ideas = me.role === "client" ? ["How is everything going?", "Please ask them to call me", "Thank you so much!"] : ["I’m on my way", "Everything is going well", "Thank you for letting me know"];
  return (
    <main className="flex h-svh flex-col">
      <Live every={6} />
      <header className="cx-top flex items-center gap-3 px-[1.15rem] pb-3">
        <Link href="/connect/messages" aria-label="Back" className="glass tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy-900"><AppIcon name="chevronLeft" size={22} /></Link>
        <Avatar who={found.person} size={44} />
        <div className="min-w-0"><h1 className="truncate text-[18px] font-semibold leading-tight text-navy-900">{first}’s chat</h1><p className="truncate text-[13.5px] text-navy-900/65">Family, visitor and the AngelCheck team</p></div>
      </header>
      <Chat personId={id} bubbles={bubbles} ideas={ideas} />
    </main>
  );
}
