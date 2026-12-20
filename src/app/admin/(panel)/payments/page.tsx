import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getPlans, listPaymentLinks } from "@/lib/db";
import { siteUrl, stripe } from "@/lib/stripe";
import { Notice, PageTitle, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function Payments({ searchParams }: PageProps<"/admin/payments">) {
  await requireAdmin();
  const sp = await searchParams;
  const [links, plans] = await Promise.all([listPaymentLinks(), getPlans()]);
  const created = param(sp.created);
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Payments" lead="Stripe payment links sent after screening, and online bookings paid at checkout." />
      {!stripe() ? <Notice tone="info">Stripe isn’t connected yet. Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to the server settings to take real payments.</Notice> : null}
      {created ? (
        <Notice>
          Payment link created. Send this to the customer:
          <a href={`/checkout/${created}`} className="mt-1 block break-all font-mono text-[14px] underline">{siteUrl()}/checkout/{created}</a>
        </Notice>
      ) : null}
      {links.length === 0 ? <p className="text-navy-900/60">No payment links yet. Create one from an accepted request.</p> : null}
      <div className="space-y-3">
        {links.map((l) => {
          const p = plans.find((x) => x.id === l.plan_id);
          return (
            <div key={l.token} className="flex flex-wrap items-center justify-between gap-3 rounded-[1.3rem] bg-white p-5 text-navy-900">
              <div>
                <p className="font-semibold">{l.customer_name || l.customer_email} · {p?.name ?? l.plan_id}</p>
                <p className="text-[13px] text-navy-900/60">{l.customer_email} · {new Date(l.created_at).toLocaleString("en-GB")} {l.founding_offer ? "· founding offer" : ""}{l.paid_at ? ` · paid ${new Date(l.paid_at).toLocaleDateString("en-GB")}` : ""}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${l.status === "paid" ? "bg-lime-500" : l.status === "cancelled" ? "bg-mist" : "bg-navy-800 text-white"}`}>{l.status}</span>
                <Link href={`/checkout/${l.token}`} target="_blank" className="text-[13px] font-semibold underline">Open checkout</Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
