import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getPlans, listActivity, listEnquiries } from "@/lib/db";
import { gbp } from "@/lib/pricing";
import { scamSigns } from "@/lib/scam";
import { makePaymentLink, setStatus } from "../../actions";
import { AdminList } from "../../_components/AdminList";
import { Notice, PageTitle, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

const typeLabels: Record<string, string> = {
  enquiry: "Enquiry",
  booking: "Online booking",
  welfare: "Welfare check",
  partnership: "Partnership",
  career: "Careers",
  "coverage-interest": "Coverage interest",
  "connect-interest": "Connect interest",
  newsletter: "Newsletter",
};
const statuses = ["new", "screening", "accepted", "declined", "closed"];

export default async function Requests({ searchParams }: PageProps<"/admin/requests">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const type = param(sp.type) ?? "all";
  const status = param(sp.status) ?? "all";
  const q = (param(sp.q) ?? "").trim().toLowerCase();
  const [enquiries, plans, activity] = await Promise.all([listEnquiries(), getPlans(), listActivity({ limit: 1000 })]);
  const shown = enquiries.filter(
    (e) =>
      (type === "all" || e.type === type) &&
      (status === "all" || e.status === status) &&
      (!q || [e.full_name, e.email, e.phone, e.ref, e.service_area, e.message].filter(Boolean).join(" ").toLowerCase().includes(q)),
  );
  const payable = plans.filter((p) => p.active);
  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ type, status, ...(q ? { q } : {}), ...patch });
    return `/admin/requests?${p}`;
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Requests & bookings" lead="Everything sent from the website: enquiries, welfare check requests, online bookings, partnership and careers forms." />
      {param(sp.error) ? <Notice tone="error">Couldn’t create that payment link. Check the plan still exists.</Notice> : null}
      <form className="mb-4 flex flex-wrap gap-2">
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Search name, email, phone, reference…" className="field !w-80 !max-w-full !rounded-full !bg-white !py-2.5" />
        <button className="rounded-full bg-navy-800 px-5 py-2.5 text-[14px] font-semibold text-white">Search</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {["all", ...Object.keys(typeLabels)].map((t) => (
          <Link key={t} href={href({ type: t })} className={`rounded-full px-3.5 py-1.5 text-[13.5px] font-medium ${type === t ? "bg-navy-900 text-white" : "bg-white text-navy-900/75"}`}>
            {t === "all" ? "All types" : typeLabels[t]} ({t === "all" ? enquiries.length : enquiries.filter((e) => e.type === t).length})
          </Link>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {["all", ...statuses].map((s) => (
          <Link key={s} href={href({ status: s })} className={`rounded-full px-3.5 py-1.5 text-[13.5px] font-medium capitalize ${status === s ? "bg-lime-500 text-navy-900" : "bg-white/60 text-navy-900/70"}`}>
            {s === "all" ? "Any status" : s}
          </Link>
        ))}
      </div>
      <div className="mt-6">
      <AdminList
        empty="Nothing here yet."
        searchPlaceholder="Filter this list…"
        initialOpen={param(sp.open) ?? null}
        sorts={[
          { key: "newest", label: "Newest first" },
          { key: "oldest", label: "Oldest first" },
          { key: "name", label: "Name A–Z" },
          { key: "status", label: "Status" },
        ]}
        rows={shown.map((e) => ({ e, signs: scamSigns(e) })).map(({ e, signs }) => ({
          id: e.id,
          title: e.full_name || e.email,
          subtitle: `${typeLabels[e.type] ?? e.type} · ${e.ref}${e.service ? ` · ${e.service}` : ""}${e.service_area ? ` · ${e.service_area}` : ""}`,
          meta: new Date(e.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
          badges: [...(signs.length ? [{ text: "Check first", tone: "red" as const }] : []), { text: e.status, tone: e.status === "new" ? ("lime" as const) : e.status === "declined" ? ("red" as const) : ("grey" as const) }],
          search: [e.email, e.phone, e.message].filter(Boolean).join(" "),
          sort: { newest: -Date.parse(e.created_at), oldest: Date.parse(e.created_at), name: (e.full_name || e.email).toLowerCase(), status: statuses.indexOf(e.status) },
          body: (
          <div className="text-navy-900">
            {signs.length ? (
              <div className="mb-4 rounded-xl bg-[#fde3e3] px-4 py-3 text-[14px] text-[#9b1c1f]">
                <p className="font-semibold">Check first: this could be a scam or spam</p>
                <ul className="mt-1 list-disc pl-5">{signs.map((w) => <li key={w}>{w}</li>)}</ul>
                <p className="mt-1">Don’t open links, send money or share details until you’re sure who it’s from. It may still be genuine.</p>
              </div>
            ) : null}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-700/70">
                  {typeLabels[e.type] ?? e.type} · {e.ref} · {new Date(e.created_at).toLocaleString("en-GB")}
                </p>
                <p className="mt-1 text-[18px] font-semibold">{e.full_name || e.email}</p>
                <p className="text-[14px] text-navy-900/70">
                  <a href={`mailto:${e.email}`} className="underline">{e.email}</a>
                  {e.phone ? <> · <a href={`tel:${e.phone}`} className="underline">{e.phone}</a></> : null}
                  {e.country ? ` · ${e.country}` : ""}
                  {e.service_area ? ` · ${e.service_area}` : ""}
                </p>
                <p className="mt-1 text-[14px] text-navy-900/70">
                  {[e.service, e.relationship, e.plan_id ? `plan: ${e.plan_id}` : null, e.marketing_opt_in ? "marketing opt-in" : null].filter(Boolean).join(" · ")}
                </p>
                {e.message ? <p className="mt-3 max-w-3xl whitespace-pre-wrap rounded-xl bg-mist p-3 text-[14px]">{e.message}</p> : null}
                {Object.keys(e.payload || {}).length ? (
                  <p className="mt-2 text-[12.5px] text-navy-900/70">{Object.entries(e.payload).map(([k, v]) => `${k}: ${String(v)}`).join(" · ")}</p>
                ) : null}
              </div>
              <form action={setStatus} className="flex items-center gap-2">
                <input type="hidden" name="id" value={e.id} />
                <select name="status" defaultValue={e.status} className="field !w-auto !py-2" aria-label="Status">
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
                <button className="rounded-full bg-navy-800 px-4 py-2.5 text-[13px] font-semibold text-white">Update</button>
              </form>
            </div>
            {activity.some((a) => a.target === e.id) ? (
              <details className="mt-3 text-[12.5px] text-navy-900/70">
                <summary className="cursor-pointer font-semibold">History</summary>
                <ul className="mt-2 space-y-1">
                  {activity
                    .filter((a) => a.target === e.id)
                    .map((a) => (
                      <li key={a.id}>
                        {new Date(a.at).toLocaleString("en-GB")} · {a.actor}: {a.action}
                      </li>
                    ))}
                </ul>
              </details>
            ) : null}
            {me.role === "owner" && ["enquiry", "welfare", "booking"].includes(e.type) ? (
              <form action={makePaymentLink} className="mt-4 flex flex-wrap items-center gap-2 border-t border-navy-900/8 pt-4">
                <input type="hidden" name="id" value={e.id} />
                <span className="text-[13px] font-semibold">After screening, send a payment link:</span>
                <select name="plan_id" defaultValue={e.plan_id || (e.type === "welfare" ? (e.payload?.priority === "priority" ? "welfare-priority" : "welfare-standard") : "essential")} className="field !w-auto !py-2" aria-label="Plan">
                  {payable.map((p) => <option key={p.id} value={p.id}>{p.name} — {gbp(p.standardPence)}</option>)}
                </select>
                <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="founding" defaultChecked className="h-4 w-4" /> Founding / introductory price</label>
                <button className="rounded-full bg-lime-500 px-4 py-2.5 text-[13px] font-semibold text-navy-900">Create Stripe payment link</button>
              </form>
            ) : null}
          </div>
          ),
        }))}
      />
      </div>
    </div>
  );
}
