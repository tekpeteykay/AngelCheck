import type { Metadata } from "next";
import { Empty } from "@/components/app/kit";
import { BillView } from "@/components/app/org/BillView";
import { orgView } from "@/lib/app/orgs";
import { billData } from "@/lib/app/org-bill";

export const metadata: Metadata = { title: "Bills" };

export default async function Statement({ searchParams }: PageProps<"/connect/org/statement">) {
  const view = await orgView();
  const sp = await searchParams;
  const { periods, bill } = await billData(view, typeof sp.bill === "string" ? sp.bill : "");
  return (
    <main className="cx-page cx-top cx-in space-y-5">
      {bill ? <BillView org={view.org} bill={bill} periods={periods} base="/connect/org/statement" /> : <Empty icon="card" title="No bills yet" text="Once visits begin, each one shows here with its price." />}
    </main>
  );
}
