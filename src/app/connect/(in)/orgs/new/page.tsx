import type { Metadata } from "next";
import { Top } from "@/components/app/kit";
import { NewOrg } from "@/components/app/org/OfficeOrg";
import { requireUser } from "@/lib/app/auth";

export const metadata: Metadata = { title: "Add an organisation" };

export default async function NewOrganisation() {
  await requireUser("office");
  return <main className="cx-page"><Top title="Add an organisation" back="/connect/orgs" /><p className="mb-6 text-[16px] leading-relaxed text-fg/75">Next you’ll set how they pay and what they can see, and invite the people who work there.</p><NewOrg /></main>;
}
