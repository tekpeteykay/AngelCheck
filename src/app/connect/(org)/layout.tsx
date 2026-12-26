import type { Metadata } from "next";
import { BottomNav } from "@/components/app/BottomNav";
import { Guide } from "@/components/app/Guide";
import { LookingBar } from "@/components/app/org/OrgParts";
import { orgView } from "@/lib/app/orgs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your organisation" };

/** An organisation's own screens. Wider than the rest of the app, because they are mostly used on a computer. */
export default async function OrgLayout({ children }: LayoutProps<"/connect">) {
  const { me, org, mode } = await orgView();
  return (
    <>
      {mode !== "org" ? <LookingBar demo={mode === "demo"} name={org.name} /> : null}
      {mode === "demo" ? <p className="only-print mb-4 text-[14px] font-semibold text-warn-fg">Example only. The people, visits and prices are made up.</p> : null}
      <div className="cx-wide">{children}</div>
      <BottomNav role="org" unread={0} />
      {mode === "org" ? <Guide key={me.id} role="org" who={me.id} seen={me.prefs.guide ?? []} /> : null}
    </>
  );
}
