import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/app/PushToggle";
import { Empty } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { getOrg } from "@/lib/app/orgs";

export const metadata: Metadata = { title: "Switched off" };

export default async function OrgOff() {
  const me = await requireUser("org");
  if ((await getOrg(me.org_id))?.active) redirect("/connect/org");
  return (
    <main className="cx-col cx-page-bare cx-top space-y-4">
      <Empty icon="lockHeart" title="Your organisation’s access is switched off" text="If you think that’s a mistake, please email hello@angelcheck.org." />
      <SignOutButton />
    </main>
  );
}
