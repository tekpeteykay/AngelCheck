import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getPlans, listPaymentLinks } from "@/lib/db";
import { siteUrl, stripe } from "@/lib/stripe";
import { AdminList } from "../../_components/AdminList";
import { Notice, PageTitle, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

const statusLabel: Record<string, string> = { pending: "Awaiting payment", paid: "Paid", past_due: "Payment failed", refunded: "Refunded", cancelled: "Cancelled" };

export default async function Payments({ searchParams }: PageProps<"/admin/payments">) {
  await requireAdmin();
  const sp = await searchParams;
  const [links, plans] = await Promise.all([listPaymentLinks(), getPlans({ includeDeleted: true })]);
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
      {links.some((l) => l.status === "past_due") ? (
        <Notice tone="info">Some renewal payments have failed. Stripe retries automatically and has emailed the customer a link to update their card.</Notice>
      ) : null}
      <AdminList
        empty="No payment links yet. Create one from an accepted request."
        searchPlaceholder="Search customer, email or plan…"
        groups={[...new Set(links.map((l) => statusLabel[l.status] ?? l.status))]}
        sorts={[
          { key: "newest", label: "Newest first" },
          { key: "oldest", label: "Oldest first" },
          { key: "name", label: "Customer A–Z" },
        ]}
        rows={links.map((l) => {
          const p = plans.find((x) => x.id === l.plan_id);
          return {
            id: l.token,
            title: l.customer_name || l.customer_email,
            subtitle: `${p?.name ?? l.plan_id} · ${new Date(l.created_at).toLocaleDateString("en-GB")}${l.founding_offer ? " · founding offer" : ""}`,
            group: statusLabel[l.status] ?? l.status,
            badges: [{ text: statusLabel[l.status] ?? l.status, tone: l.status === "paid" ? ("lime" as const) : l.status === "past_due" ? ("red" as const) : ("grey" as const) }],
            search: [l.customer_email, l.plan_id].join(" "),
            sort: { newest: -Date.parse(l.created_at), oldest: Date.parse(l.created_at), name: (l.customer_name || l.customer_email).toLowerCase() },
            body: (
              <div className="space-y-2 text-[14px] text-navy-900">
                <p>{l.customer_email} · created {new Date(l.created_at).toLocaleString("en-GB")}{l.paid_at ? ` · paid ${new Date(l.paid_at).toLocaleDateString("en-GB")}` : ""}</p>
                {l.last_event ? (
                  <p className={l.status === "past_due" ? "font-semibold text-[#a3242a]" : "text-navy-900/70"}>
                    Last update: {l.last_event}{l.last_event_at ? ` · ${new Date(l.last_event_at).toLocaleString("en-GB")}` : ""}
                    {l.refunded_pence ? ` · refunded £${(l.refunded_pence / 100).toFixed(2)}` : ""}
                  </p>
                ) : null}
                <p className="flex flex-wrap gap-4">
                  <Link href={`/checkout/${l.token}`} target="_blank" className="font-semibold underline">Open checkout</Link>
                  {l.stripe_customer_id && !l.stripe_customer_id.startsWith("sim") ? (
                    <a href={`https://dashboard.stripe.com/customers/${l.stripe_customer_id}`} target="_blank" rel="noreferrer" className="font-semibold underline">Open in Stripe</a>
                  ) : null}
                </p>
              </div>
            ),
          };
        })}
      />
    </div>
  );
}
