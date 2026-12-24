import { BottomNav } from "@/components/app/BottomNav";
import { InstallPopup } from "@/components/app/Install";
import { requireUser } from "@/lib/app/auth";
import { threadsFor } from "@/lib/app/visits";

export const dynamic = "force-dynamic";

export default async function SignedIn({ children }: LayoutProps<"/connect">) {
  const me = await requireUser();
  const unread = (await threadsFor(me)).reduce((n, t) => n + t.unread, 0);
  return (
    <>
      <div className="cx-col">{children}</div>
      <BottomNav role={me.role} unread={unread} />
      <InstallPopup wait={12000} />
    </>
  );
}
