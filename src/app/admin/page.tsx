import type { Metadata } from "next";
import Link from "next/link";
import { adminConfigured, isAdmin } from "@/lib/admin-auth";
import { listEnquiries, listPaymentLinks, getPlans, storageMode } from "@/lib/db";
import { gbp } from "@/lib/pricing";
import { siteUrl, stripe } from "@/lib/stripe";
import { Container } from "@/components/ui";
import { login, logout, makePaymentLink, setStatus, updatePlan } from "./actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const typeLabels: Record<string, string> = {
  enquiry: "Enquiry",
  booking: "Online booking",
  welfare: "Welfare check",
  partnership: "Partnership",
  career: "Careers",
  "coverage-interest": "Coverage interest",
  "connect-interest": "Connect interest",
};

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const shell = (children: React.ReactNode) => (
    <section className="p-2 sm:p-3">
      <div className="min-h-[70vh] rounded-[1.6rem] bg-navy-900 px-4 pb-16 pt-28 sm:rounded-[2rem] sm:px-8">
        <Container>{children}</Container>
      </div>
    </section>
  );

  if (!adminConfigured())
    return shell(
      <div className="mx-auto max-w-lg rounded-[1.5rem] bg-white p-8">
        <h1 className="text-[26px] font-medium text-navy-900">Admin not set up</h1>
        <p className="mt-3 text-navy-900/70">Add <code className="rounded bg-mist px-1.5">ADMIN_PASSWORD</code> (8+ characters) to <code className="rounded bg-mist px-1.5">.env.local</code> and restart the dev server.</p>
      </div>,
    );

  if (!(await isAdmin()))
    return shell(
      <form action={login} className="mx-auto max-w-md rounded-[1.5rem] bg-white p-8">
        <h1 className="text-[26px] font-medium text-navy-900">AngelCheck admin</h1>
        <p className="mt-2 text-[14.5px] text-navy-900/65">Screen enquiries, send payment links and edit prices.</p>
        <label htmlFor="password" className="mt-6 block text-[13.5px] font-semibold text-navy-900">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field mt-2" />
        {sp.error ? <p className="mt-2 text-[13px] font-medium text-[#d2373c]">Incorrect password.</p> : null}
        <button className="mt-5 h-12 w-full rounded-full bg-navy-800 font-semibold text-white">Sign in</button>
      </form>,
    );

  const tab = typeof sp.tab === "string" ? sp.tab : "enquiries";
  const filter = typeof sp.type === "string" ? sp.type : "all";
  const [enquiries, links, plans] = await Promise.all([listEnquiries(), listPaymentLinks(), getPlans()]);
  const shown = filter === "all" ? enquiries : enquiries.filter((e) => e.type === filter);
  const payable = plans.filter((p) => p.active);
  const created = typeof sp.created === "string" ? sp.created : null;

  return shell(
    <div className="text-white">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-medium">Admin</h1>
          <p className="text-[13.5px] text-white/60">
            Data: <strong className="text-lime-400">{storageMode() === "supabase" ? "Supabase" : "Local file (.data/store.json)"}</strong> · Stripe:{" "}
            <strong className="text-lime-400">{stripe() ? ((process.env.STRIPE_SECRET_KEY || "").startsWith("sk_test") ? "Test mode" : "Live") : "Not configured"}</strong>
          </p>
        </div>
        <form action={logout}><button className="rounded-full border border-white/20 px-4 py-2 text-[14px]">Sign out</button></form>
      </div>

      <nav className="mt-6 flex gap-2">
        {[
          ["enquiries", `Enquiries (${enquiries.length})`],
          ["payments", `Payment links (${links.length})`],
          ["pricing", "Pricing"],
        ].map(([k, l]) => (
          <Link key={k} href={`/admin?tab=${k}`} className={`rounded-full px-4 py-2 text-[14px] font-semibold ${tab === k ? "bg-lime-500 text-navy-900" : "bg-white/10"}`}>{l}</Link>
        ))}
      </nav>

      {tab === "enquiries" ? (
        <div className="mt-6">
          <div className="flex flex-wrap gap-2">
            {["all", ...Object.keys(typeLabels)].map((t) => (
              <Link key={t} href={`/admin?tab=enquiries&type=${t}`} className={`rounded-full px-3 py-1.5 text-[13px] ${filter === t ? "bg-white text-navy-900" : "bg-white/5 text-white/70"}`}>
                {t === "all" ? "All" : typeLabels[t]}
              </Link>
            ))}
          </div>
          {shown.length === 0 ? <p className="mt-8 text-white/60">No submissions yet. Try a form on the site.</p> : null}
          <ul className="mt-6 space-y-3">
            {shown.map((e) => (
              <li key={e.id} className="rounded-[1.3rem] bg-white p-5 text-navy-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-navy-700/70">
                      {typeLabels[e.type]} · {e.ref} · {new Date(e.created_at).toLocaleString("en-GB")}
                    </p>
                    <p className="mt-1 text-[18px] font-semibold">{e.full_name || e.email}</p>
                    <p className="text-[14px] text-navy-900/70">
                      {e.email}{e.phone ? ` · ${e.phone}` : ""}{e.country ? ` · ${e.country}` : ""}{e.service_area ? ` · ${e.service_area}` : ""}
                    </p>
                    <p className="mt-1 text-[14px] text-navy-900/70">
                      {[e.service, e.relationship, e.plan_id ? `plan: ${e.plan_id}` : null, e.marketing_opt_in ? "marketing opt-in" : null].filter(Boolean).join(" · ")}
                    </p>
                    {e.message ? <p className="mt-3 max-w-3xl whitespace-pre-wrap rounded-xl bg-mist p-3 text-[14px]">{e.message}</p> : null}
                    {Object.keys(e.payload || {}).length ? (
                      <p className="mt-2 text-[12.5px] text-navy-900/60">{Object.entries(e.payload).map(([k, v]) => `${k}: ${String(v)}`).join(" · ")}</p>
                    ) : null}
                  </div>
                  <form action={setStatus} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <select name="status" defaultValue={e.status} className="field !w-auto !py-2">
                      {["new", "screening", "accepted", "declined", "closed"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button className="rounded-full bg-navy-800 px-4 py-2.5 text-[13px] font-semibold text-white">Update</button>
                  </form>
                </div>
                {["enquiry", "welfare", "booking"].includes(e.type) ? (
                  <form action={makePaymentLink} className="mt-4 flex flex-wrap items-center gap-2 border-t border-navy-900/8 pt-4">
                    <input type="hidden" name="id" value={e.id} />
                    <span className="text-[13px] font-semibold">After screening, send a payment link:</span>
                    <select name="plan_id" defaultValue={e.plan_id || (e.type === "welfare" ? (e.payload?.priority === "priority" ? "welfare-priority" : "welfare-standard") : "essential")} className="field !w-auto !py-2">
                      {payable.map((p) => <option key={p.id} value={p.id}>{p.name} — {gbp(p.standardPence)}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="founding" defaultChecked className="h-4 w-4" /> Founding / introductory price</label>
                    <button className="rounded-full bg-lime-500 px-4 py-2.5 text-[13px] font-semibold text-navy-900">Create Stripe payment link</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "payments" ? (
        <div className="mt-6 space-y-3">
          {created ? (
            <div className="rounded-[1.3rem] bg-lime-500 p-5 text-navy-900">
              <p className="font-semibold">Payment link created. Send this to the customer:</p>
              <a href={`/checkout/${created}`} className="mt-1 block break-all font-mono text-[14px] underline">{siteUrl()}/checkout/{created}</a>
            </div>
          ) : null}
          {links.length === 0 ? <p className="text-white/60">No payment links yet. Create one from an accepted enquiry.</p> : null}
          {links.map((l) => {
            const p = plans.find((x) => x.id === l.plan_id);
            return (
              <div key={l.token} className="flex flex-wrap items-center justify-between gap-3 rounded-[1.3rem] bg-white p-5 text-navy-900">
                <div>
                  <p className="font-semibold">{l.customer_name || l.customer_email} · {p?.name ?? l.plan_id}</p>
                  <p className="text-[13px] text-navy-900/60">{l.customer_email} · {new Date(l.created_at).toLocaleString("en-GB")} {l.founding_offer ? "· founding offer" : ""}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${l.status === "paid" ? "bg-lime-500" : l.status === "cancelled" ? "bg-mist" : "bg-navy-800 text-white"}`}>{l.status}</span>
                  <Link href={`/checkout/${l.token}`} className="text-[13px] font-semibold underline">Open checkout</Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {tab === "pricing" ? (
        <div className="mt-6 space-y-3">
          <p className="text-[14px] text-white/65">Edit plan names, entitlements and prices (in pounds, including VAT). Changes appear on the website immediately.</p>
          {sp.saved ? <p className="rounded-xl bg-lime-500 px-4 py-2 text-[14px] font-semibold text-navy-900">Saved {String(sp.saved)}.</p> : null}
          {plans.map((p) => (
            <form key={p.id} action={updatePlan} className="grid gap-3 rounded-[1.3rem] bg-white p-5 text-navy-900 md:grid-cols-[1.2fr_1.5fr_0.6fr_0.6fr_auto] md:items-end">
              <input type="hidden" name="id" value={p.id} />
              <label className="text-[12px] font-semibold">Name<input name="name" defaultValue={p.name} className="field mt-1 !py-2" /></label>
              <label className="text-[12px] font-semibold">Allowance<input name="allowance" defaultValue={p.allowance} className="field mt-1 !py-2" /></label>
              <label className="text-[12px] font-semibold">Standard £<input name="standard" inputMode="decimal" defaultValue={(p.standardPence / 100).toFixed(2)} className="field mt-1 !py-2" /></label>
              <label className="text-[12px] font-semibold">Intro £<input name="intro" inputMode="decimal" defaultValue={p.introPence ? (p.introPence / 100).toFixed(2) : ""} className="field mt-1 !py-2" /></label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-[12px]"><input type="checkbox" name="active" defaultChecked={p.active} /> Active</label>
                <label className="flex items-center gap-1.5 text-[12px]"><input type="checkbox" name="highlight" defaultChecked={!!p.highlight} /> Highlight</label>
                <button className="rounded-full bg-navy-800 px-4 py-2.5 text-[13px] font-semibold text-white">Save</button>
              </div>
              <input type="hidden" name="summary" value={p.summary} />
            </form>
          ))}
        </div>
      ) : null}
    </div>,
  );
}
