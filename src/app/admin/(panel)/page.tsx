import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminUsers, listCmsRows, listEnquiries, listPaymentLinks, liveWithoutDatabase, recentCmsChanges, storageMode } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { crmConfigured } from "@/lib/crm";
import { stripe } from "@/lib/stripe";
import { pageById, sectionLabel } from "@/lib/cms/schema";
import { Glyph } from "../_components/AdminNav";
import { Notice, PageTitle, btnLime, card, param } from "../_components/bits";

export const dynamic = "force-dynamic";

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const me = await requireAdmin();
  const [enquiries, links, rows, changes, users] = await Promise.all([listEnquiries(), listPaymentLinks(), listCmsRows(), recentCmsChanges(8), listAdminUsers()]);
  const fresh = enquiries.filter((e) => e.status === "new");
  const paid = links.filter((l) => l.status === "paid").length;
  const stripeMode = stripe() ? ((process.env.STRIPE_SECRET_KEY || "").startsWith("sk_test") ? "Test mode" : "Live") : "Not connected";

  const tiles = [
    { label: "New requests", value: fresh.length, href: "/admin/requests?status=new", icon: "inbox" },
    { label: "Payment links paid", value: `${paid} / ${links.length}`, href: "/admin/payments", icon: "card" },
    { label: "Sections edited", value: rows.length, href: "/admin/content", icon: "pen" },
    { label: "Hidden sections", value: rows.filter((r) => r.hidden).length, href: "/admin/content?hidden=1", icon: "site" },
  ];

  const shortcuts = [
    ["Home page banner", "/admin/content/home?section=hero"],
    ["Prices", "/admin/plans"],
    ["FAQs", "/admin/content/shared?section=faqs"],
    ["Services", "/admin/content/shared?section=services"],
    ["Contact details", "/admin/content/settings?section=contact"],
    ["Coverage postcodes", "/admin/content/settings?section=coverage"],
    ["Menu", "/admin/content/settings?section=header"],
    ["Footer", "/admin/content/settings?section=footer"],
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {liveWithoutDatabase() ? (
        <Notice tone="error">The database isn’t connected on the live site, so forms and edits can’t be saved. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel and redeploy.</Notice>
      ) : null}
      {param(sp.denied) ? <Notice tone="error">Only owners can open that page.</Notice> : null}
      {me.master && users.length === 0 ? (
        <Notice tone="info">
          You’re signed in with the master password. <Link href="/admin/users" className="font-semibold underline">Create named logins</Link> for yourself and your team so every change shows who made it.
        </Notice>
      ) : null}
      {!me.master && me.role === "owner" && !users.find((u) => u.id === me.id)?.totp_enabled ? (
        <Notice tone="info">
          Your login is protected by a password only. <Link href="/admin/account" className="font-semibold underline">Turn on two-step login</Link> so a stolen password isn’t enough to get in. It also switches off the shared master password.
        </Notice>
      ) : null}
      <PageTitle title={`Hello, ${me.name.split(" ")[0]}`} lead="Change any wording, image, price or section on the website. Changes go live as soon as you save.">
        <Link href="/admin/content" className={btnLime}>
          <Glyph name="pen" /> Edit the website
        </Link>
      </PageTitle>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className={`${card} group flex items-center gap-4 hover:ring-2 hover:ring-lime-500`}>
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy-900 text-lime-400"><Glyph name={t.icon} /></span>
            <span>
              <span className="block text-[26px] font-semibold leading-none text-navy-900">{t.value}</span>
              <span className="text-[13.5px] text-navy-900/70">{t.label}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className={card}>
          <h2 className="text-[18px] font-semibold text-navy-900">Newest requests</h2>
          {enquiries.length === 0 ? <p className="mt-3 text-[14.5px] text-navy-900/70">Nothing yet. Requests from the website forms and online bookings appear here.</p> : null}
          <ul className="mt-3 divide-y divide-navy-900/8">
            {enquiries.slice(0, 6).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-navy-900">{e.full_name || e.email}</p>
                  <p className="text-[13px] text-navy-900/65">{e.type} · {e.ref} · {when(e.created_at)}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${e.status === "new" ? "bg-lime-500 text-navy-900" : "bg-mist text-navy-900/70"}`}>{e.status}</span>
              </li>
            ))}
          </ul>
          <Link href="/admin/requests" className="mt-3 inline-block text-[14px] font-semibold text-navy-700 underline">All requests</Link>
        </section>

        <section className={card}>
          <h2 className="text-[18px] font-semibold text-navy-900">Recent website changes</h2>
          {changes.length === 0 ? <p className="mt-3 text-[14.5px] text-navy-900/70">No edits yet. Every save is listed here and can be undone.</p> : null}
          <ul className="mt-3 space-y-2.5">
            {changes.map((c) => {
              const [page, section] = c.key.split(".");
              return (
                <li key={c.id}>
                  <Link href={`/admin/content/${page}?section=${section}`} className="block rounded-xl px-3 py-2 hover:bg-mist">
                    <p className="text-[14.5px] font-semibold text-navy-900">{pageById[page]?.label ?? page} › {sectionLabel(page, section)}</p>
                    <p className="text-[12.5px] text-navy-900/65">{c.saved_by || "Someone"} · {when(c.saved_at)}{c.value === null ? " · reset" : c.hidden ? " · hidden" : ""}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className={`${card} mt-6`}>
        <h2 className="text-[18px] font-semibold text-navy-900">Quick edits</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {shortcuts.map(([l, h]) => (
            <Link key={h} href={h} className="rounded-full bg-mist px-4 py-2 text-[14px] font-medium text-navy-900 hover:bg-lime-300">{l}</Link>
          ))}
        </div>
      </section>

      <section className={`${card} mt-6 grid gap-3 text-[14px] sm:grid-cols-3 lg:grid-cols-6`}>
        <p><span className="text-navy-900/65">Content saved in</span><br /><strong>{storageMode() === "supabase" ? "Supabase database" : "Local file (Supabase keys not set)"}</strong></p>
        <p><span className="text-navy-900/65">Stripe payments</span><br /><strong>{stripeMode}</strong></p>
        <p><span className="text-navy-900/65">Website logins</span><br /><strong>{users.filter((u) => u.active).length} active</strong></p>
        <p><span className="text-navy-900/65">Emails</span><br /><strong>{emailConfigured() ? "On" : "Off (add RESEND_API_KEY + EMAIL_FROM)"}</strong></p>
        <p><span className="text-navy-900/65">Spam check</span><br /><strong>{process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? "Turnstile on" : "Basic (add Turnstile keys)"}</strong></p>
        <p><span className="text-navy-900/65">HubSpot CRM</span><br /><strong>{crmConfigured() ? "On" : "Off (optional: HUBSPOT_ACCESS_TOKEN)"}</strong></p>
      </section>
    </div>
  );
}
