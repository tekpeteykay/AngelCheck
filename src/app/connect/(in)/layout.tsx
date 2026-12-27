import { BottomNav } from "@/components/app/BottomNav";
import { ComeBack } from "@/components/app/ComeBack";
import { Guide } from "@/components/app/Guide";
import { InstallPopup } from "@/components/app/Install";
import { PhonesOnly } from "@/components/app/PhonesOnly";
import { PullDown } from "@/components/app/PullDown";
import { PushPopup } from "@/components/app/PushToggle";
import { SideNav } from "@/components/app/SideNav";
import { ScreenTrail } from "@/components/app/VisitCard";
import { getAppT, requireUser } from "@/lib/app/auth";
import { needsPhone } from "@/lib/app/device";
import { openFollowUps } from "@/lib/app/followups";
import { appKeys, notices } from "@/lib/app/store";
import { mini, peopleFor, threadsFor } from "@/lib/app/visits";

export const dynamic = "force-dynamic";

export default async function SignedIn({ children }: LayoutProps<"/connect">) {
  const me = await requireUser("client", "staff", "office");
  if (await needsPhone(me.role)) return <PhonesOnly email={me.email} />;
  const unread = (await threadsFor(me)).reduce((n, t) => n + t.unread, 0);
  // Family who were only invited to look came to see visits, so they aren’t asked to install anything straight away.
  const follows = me.role === "client" ? await peopleFor(me) : [];
  const invited = follows.length > 0 && !follows.some((a) => a.mine);
  const t = await getAppT();
  const why = {
    client: t("Know the moment a visit starts and finishes, with fewer emails."),
    staff: t("Hear straight away about new or changed visits."),
    office: "Hear straight away about bookings and concerns.",
      org: "", // they have a layout of their own
  }[me.role];
  const office = me.role === "office";
  // Only the menu down the side, on a computer, shows these two.
  const [follow, news] = office ? await Promise.all([openFollowUps().then((x) => x.length), notices.list({ eq: { user_id: me.id, read_at: null }, limit: 100 }).then((x) => x.length)]) : [0, 0];
  return (
    <>
      <ComeBack />
      <ScreenTrail />
      <PullDown />
      {office ? (
        <div className="cx-office">
          <SideNav me={mini(me)} counts={{ unread, follow, news }} />
          <div className="cx-col">{children}</div>
        </div>
      ) : <div className="cx-col">{children}</div>}
      <div className={office ? "lg:hidden" : undefined}><BottomNav role={me.role} unread={unread} /></div>
      <PushPopup publicKey={(await appKeys()).vapidPublic} text={why} />
      <InstallPopup wait={12000} screens={invited ? 4 : 1} />
      <Guide key={me.id} role={me.role} who={me.id} seen={me.prefs.guide ?? []} />
    </>
  );
}
