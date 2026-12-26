import { Empty, LinkRow, Top } from "@/components/app/kit";
import { NoticeList } from "@/components/app/NoticeList";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { notices } from "@/lib/app/store";
import { ago } from "@/lib/app/time";
import { sb } from "@/lib/db";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Notifications"));

export default async function Notices({ searchParams }: PageProps<"/connect/notices">) {
  const t = await getAppT();
  const me = await requireUser();
  const archived = (await searchParams).show === "archived";
  const all = await notices.list({ eq: { user_id: me.id }, order: ["created_at", "desc"], limit: 400 });
  const put = all.filter((n) => n.archived_at);
  const list = (archived ? put : all.filter((n) => !n.archived_at)).slice(0, 60);
  return (
    <main className="cx-page">
      <Top title={archived ? t("Archived") : t("Notifications")} back={archived ? "/connect/notices" : "/connect"} />
      <div className="cx-in space-y-5">
        {list.length ? (
          <div>
            <NoticeList
              key={archived ? "archived" : "all"}
              archived={archived}
              canArchive={!sb() || all.some((n) => "archived_at" in n)}
              list={list.map((n) => ({ id: n.id, title: n.title, body: n.body, url: n.url, icon: n.icon, fresh: !n.read_at, when: ago(n.created_at, t) }))}
            />
          </div>
        ) : archived ? <Empty icon="archive" title={t("Nothing archived")} text={t("Notifications you archive will show here.")} /> : <Empty icon="bell" title={t("All quiet")} text={t("We’ll tell you here when something happens with a visit.")} />}
        {!archived && put.length ? <div className="tray"><LinkRow href="/connect/notices?show=archived" icon="archive" title={t("Archived")} /></div> : null}
      </div>
    </main>
  );
}
