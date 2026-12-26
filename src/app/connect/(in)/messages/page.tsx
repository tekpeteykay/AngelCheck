import { AppIcon } from "@/components/app/AppIcon";
import { ChatList } from "@/components/app/ChatList";
import { Live } from "@/components/app/client";
import { Empty, Top } from "@/components/app/kit";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { ago } from "@/lib/app/time";
import { threadsFor } from "@/lib/app/visits";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Messages"));

export default async function Messages() {
  const t = await getAppT();
  const me = await requireUser();
  const threads = (await threadsFor(me)).filter((x) => me.role !== "office" || x.last);
  const page = (
    <main className="cx-page">
      <Live every={20} />
      <Top title={t("Messages")} />
      {threads.length ? (
        <ChatList family={me.role === "client"} list={threads.map((x) => ({ ...x, when: x.last ? ago(x.last.at, t) : "" }))} />
      ) : (
        <Empty icon="chat" title={t("No messages yet")} text={me.role === "client" ? t("Add someone first. Then you can chat with their visitor and our team here.") : t("Messages from families will show here.")} />
      )}
    </main>
  );
  if (me.role !== "office") return page;
  return (
    <div className="cx-chats">
      {page}
      <div className="hidden flex-col items-center justify-center gap-4 text-center lg:flex">
        <span className="mist-lime inline-flex h-16 w-16 items-center justify-center rounded-full text-fg"><AppIcon name="chat" size={28} /></span>
        <p className="text-[17px] text-fg/70">{threads.length ? "Pick a chat to read it here." : "Chats open here."}</p>
      </div>
    </div>
  );
}
