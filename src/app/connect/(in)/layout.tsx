import { BottomNav } from "@/components/app/BottomNav";
import { InstallPopup } from "@/components/app/Install";
import { requireUser } from "@/lib/app/auth";
import { peopleFor, threadsFor } from "@/lib/app/visits";

export const dynamic = "force-dynamic";

export default async function SignedIn({ children }: LayoutProps<"/connect">) {
  const me = await requireUser();
  const unread = (await threadsFor(me)).reduce((n, t) => n + t.unread, 0);
  // Family who were only invited to look came to see visits, so they aren’t asked to install anything straight away.
  const follows = me.role === "client" ? await peopleFor(me) : [];
  const invited = follows.length > 0 && !follows.some((a) => a.mine);
  return (
    <>
      <div className="cx-col">{children}</div>
      <BottomNav role={me.role} unread={unread} />
      <InstallPopup wait={12000} screens={invited ? 4 : 1} />
    </>
  );
}
