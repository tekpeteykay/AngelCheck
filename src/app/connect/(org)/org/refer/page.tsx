import type { Metadata } from "next";
import { ReferForm } from "@/components/app/org/ReferForm";
import { orgView } from "@/lib/app/orgs";
import { dayKey } from "@/lib/app/time";

export const metadata: Metadata = { title: "Refer someone" };

export default async function Refer() {
  const { me, org, mode } = await orgView();
  return (
    <main className="cx-page cx-top cx-in space-y-5">
      <header><h1 className="text-[30px] font-semibold leading-tight text-fg">Refer someone</h1><p className="mt-1.5 max-w-2xl text-[16px] leading-relaxed text-fg/75">Please talk to them first. We only visit people who are happy to have us, and they choose what we share with you.</p></header>
      <ReferForm by={mode === "org" ? me.name : ""} today={dayKey()} mustShare={org.settings.without_sharing === "no"} wellbeing={org.settings.wellbeing} />
    </main>
  );
}
