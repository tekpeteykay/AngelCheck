import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/cms";
import { inApp } from "@/lib/app/team";
import { findPersonData, ignoreMissingApp, listActivity, storageMode } from "@/lib/db";
import { erasePersonAction, runCleanupNow } from "../../actions";
import { Notice, PageTitle, btn, btnGhost, btnLime, btnNavy, card, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

const roles = { client: "a client", staff: "a visitor", office: "in the office", org: "at an organisation" };

export default async function Privacy({ searchParams }: PageProps<"/admin/privacy">) {
  await requireAdmin("owner");
  const sp = await searchParams;
  const email = (param(sp.email) ?? "").trim().toLowerCase();
  const [found, app, activity, content] = await Promise.all([email ? findPersonData(email) : null, email ? inApp(email).catch(ignoreMissingApp) : null, listActivity({ limit: 40, people: true }), getContent()]);
  const months = Number(content.settings.privacy.retentionMonths) || 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageTitle title="Privacy & backups" lead="Answer data requests, erase a person’s information, download a backup and see who changed what." />
      {param(sp.saved) ? <Notice>{param(sp.saved)}</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">Find a person’s data</h2>
        <p className="mt-1 text-[14px] text-navy-900/65">When someone asks what you hold about them, or asks you to delete it (UK GDPR). Search by the email they used.</p>
        <form className="mt-4 flex flex-wrap gap-2" action="/admin/privacy">
          <label htmlFor="p-email" className="sr-only">Email</label>
          <input id="p-email" name="email" type="email" defaultValue={email} required placeholder="name@example.com" className="field !w-auto min-w-[260px] flex-1 !py-2.5" />
          <button className={btnNavy}>Search</button>
        </form>
        {found ? (
          <div className="mt-5 space-y-4">
            <p className="text-[14.5px] text-navy-900">
              <strong>{found.enquiries.length}</strong> requests and <strong>{found.payments.length}</strong> payment records for <strong>{email}</strong>.
            </p>
            {app ? (
              <p className="text-[14.5px] text-navy-900">
                {app.role ? <><strong>In the app:</strong> {app.name || "no name yet"}, {roles[app.role]}. {app.role === "client" ? `They added ${app.people} ${app.people === 1 ? "person" : "people"}, with ${app.visits} ${app.visits === 1 ? "visit" : "visits"}.` : ""}</> : <><strong>In the app:</strong> invited to follow someone’s visits, but hasn’t signed in.</>}
              </p>
            ) : null}
            {found.enquiries.length ? (
              <ul className="space-y-1 text-[13.5px] text-navy-900/75">
                {found.enquiries.map((e) => (
                  <li key={e.id}>{e.ref} · {e.type} · {e.status} · {new Date(e.created_at).toLocaleDateString("en-GB")}</li>
                ))}
              </ul>
            ) : null}
            {app?.stop ? <p className="border-t border-navy-900/8 pt-4 text-[14.5px] font-semibold text-[#9b1c1f]">You can’t erase them yet. {app.stop}</p> : null}
            {found.enquiries.length || found.payments.length || app ? (
              <div className="flex flex-wrap items-start gap-3 border-t border-navy-900/8 pt-4">
                <a href={`/api/admin/person?email=${encodeURIComponent(email)}`} className={btnGhost}>Download their data (JSON)</a>
                {app?.stop ? null : <form action={erasePersonAction} className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#fde3e3]/60 p-3">
                  <input type="hidden" name="email" value={email} />
                  <label className="flex items-center gap-2 text-[13.5px] text-[#9b1c1f]">
                    <input type="checkbox" name="confirm" className="h-4 w-4" /> Erase this person. Requests are deleted for good; payment records keep only the amounts.{app ? " Their app account goes too, with the people they added, visits, photos and messages." : ""}
                  </label>
                  {app?.worries ? (
                    <label className="flex w-full items-start gap-2 text-[13.5px] text-[#9b1c1f]">
                      <input type="checkbox" name="worries" className="mt-0.5 h-4 w-4 shrink-0" /> <span>Also delete the {app.worries === 1 ? "worry" : `${app.worries} worries`} on record about people they added. Leave this empty to keep {app.worries === 1 ? "it" : "them"}, with only the person’s name and what was done.</span>
                    </label>
                  ) : null}
                  <button className={`${btn} bg-[#b3262b] text-white hover:bg-[#9b1c1f]`}>Erase</button>
                </form>}
              </div>
            ) : null}
            <p className="text-[12.5px] text-navy-900/65">Also delete them in Stripe (Customers), HubSpot and your email inbox if they appear there.</p>
          </div>
        ) : null}
      </section>

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">Keeping data only as long as needed</h2>
        <p className="mt-1 text-[14px] text-navy-900/65">
          {months
            ? `Every night, closed and declined requests older than ${months} months are deleted automatically.`
            : "Automatic deletion is off."}{" "}
          Change the number in Website content › Settings › Privacy & data retention.
        </p>
        <form action={runCleanupNow} className="mt-4">
          <button className={btnGhost}>Run the clean-up now</button>
        </form>
      </section>

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">Backups</h2>
        <p className="mt-1 text-[14px] text-navy-900/65">
          Download everything the website stores: requests, payments, prices, all website text and team logins (without passwords). Keep the file somewhere private, as it contains personal data.
          {storageMode() === "supabase" ? " A weekly encrypted backup can also run automatically from GitHub (see the README)." : ""}
        </p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- an API download, not a page */}
        <a href="/api/admin/backup" className={`${btnLime} mt-4`}>Download a backup</a>
      </section>

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">Recent activity</h2>
        {activity.length === 0 ? <p className="mt-2 text-[14px] text-navy-900/70">Nothing yet.</p> : null}
        <ul className="mt-3 divide-y divide-navy-900/8 text-[13.5px]">
          {activity.map((a) => (
            <li key={a.id} className="flex flex-wrap gap-x-3 py-2">
              <span className="text-navy-900/65">{new Date(a.at).toLocaleString("en-GB")}</span>
              <span className="font-semibold text-navy-900">{a.actor}</span>
              <span className="text-navy-900/75">{a.action}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12.5px] text-navy-900/65">Website text changes are also kept, with who saved them, in each section’s history.</p>
      </section>
    </div>
  );
}
