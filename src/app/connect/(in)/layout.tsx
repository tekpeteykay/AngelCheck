import { BottomNav } from "@/components/app/BottomNav";
import { ComeBack } from "@/components/app/ComeBack";
import { Guide } from "@/components/app/Guide";
import { InstallPopup } from "@/components/app/Install";
import { PushPopup } from "@/components/app/PushToggle";
import { getAppT, requireUser } from "@/lib/app/auth";
import { appKeys } from "@/lib/app/store";
import { peopleFor, threadsFor } from "@/lib/app/visits";

export const dynamic = "force-dynamic";

export default async function SignedIn({ children }: LayoutProps<"/connect">) {
  const me = await requireUser("client", "staff", "office");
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
  return (
    <>
      <ComeBack />
      <div className="cx-col">{children}</div>
      <BottomNav role={me.role} unread={unread} />
      <PushPopup publicKey={(await appKeys()).vapidPublic} text={why} mayInstall={!invited} />
      <InstallPopup wait={12000} screens={invited ? 4 : 1} />
      <Guide key={me.id} role={me.role} who={me.id} seen={me.prefs.guide ?? []} />
    </>
  );
}
