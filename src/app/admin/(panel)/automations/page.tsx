import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { finishedReports, type ReportDays } from "@/lib/app/office-report";
import { count } from "@/lib/app/org-words";
import { allOrgs } from "@/lib/app/orgs";
import { automationSettings, type AutomationSwitch } from "@/lib/app/store";
import { friendlyTime } from "@/lib/app/time";
import { getContent } from "@/lib/cms";
import { AUTOMATION, listActivity } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { emailReportNow, saveKeeping, saveRenewals, switchAutomation } from "../../automation-actions";
import { Notice, PageTitle, btnGhost, btnNavy, label, card, param } from "../../_components/bits";
import { keepChoices } from "../../keep-choices";

export const dynamic = "force-dynamic";

// The switches people can use here. Everything else on the page is set somewhere else, or always on.
const jobs: { key: AutomationSwitch; title: string; text: string; edit?: [string, string] }[] = [
  { key: "autoReply", title: "Reply to emails", text: "Anyone who emails one of your AngelCheck addresses is told it arrived, with a link or two that fits what they asked. One a day to each person. Never to spam, other automatic emails, or people already talking to you.", edit: ["Change the wording", "/admin/content/settings?section=autoReply"] },
  { key: "weekly", title: "Weekly report", text: "Emailed to the team every Monday morning, with a PDF." },
  { key: "monthly", title: "Monthly report", text: "Emailed to the team on the 1st of each month, with a PDF." },
  { key: "chase", title: "Remind the team about website requests", text: "Requests still marked as new after a day are listed in the team’s daily summary, for up to two weeks. After 2 days the office gets a pop-up, and after 4 and 7 days an email too.", edit: ["See the requests", "/admin/requests"] },
  { key: "suggest", title: "Ask visitors who are free", text: "When a visit has nobody after an hour, up to three visitors who are free and nearby are asked if they can go. Everyone who’s free is asked once it’s less than two days away. The office still decides who goes, and can see how far away each visitor lives." },
  { key: "renewals", title: "DBS and training reminders", text: "The office and the visitor are told 8 weeks, 4 weeks and 1 week before one is due again, on the day, and then once a month. It never stops anyone’s visits by itself." },
  { key: "hours", title: "Visitor hours", text: "On the 1st of each month the office is told that last month’s hours and miles are ready.", edit: ["See the hours", "/admin/hours"] },
  { key: "followUp", title: "Follow-up messages", text: "The day after someone’s first visit, whoever booked it is asked how it went, unless a worry was raised. Anyone who books and doesn’t pay gets one reminder to finish." },
];

function Switch({ job, on, can }: { job: (typeof jobs)[number]; on: boolean; can: boolean }) {
  const look = <span className={`flex h-7 w-12 items-center rounded-full p-1 transition ${on ? "bg-lime-500" : "bg-navy-900/25"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition ${on ? "translate-x-5" : ""}`} /></span>;
  if (!can) return <span className="shrink-0 rounded-full bg-mist px-3 py-1 text-[13px] font-semibold text-navy-900">{on ? "On" : "Off"}</span>;
  return (
    <form action={switchAutomation} className="shrink-0">
      <input type="hidden" name="key" value={job.key} />
      <input type="hidden" name="on" value={on ? "no" : "yes"} />
      <button role="switch" aria-checked={on} aria-label={job.title} className="cursor-pointer p-1">{look}</button>
    </form>
  );
}

const monthsLabel = (m: number) => (m < 12 ? `${m} months` : count(m / 12, "year"));

function Years({ name, title, value }: { name: string; title: string; value: number }) {
  return (
    <label className={label}>
      {title}
      <select name={name} defaultValue={value} className="field mt-1.5">
        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>After {count(n, "year")}</option>)}
        <option value={0}>Don’t remind us</option>
      </select>
    </label>
  );
}

function Reports({ title, list }: { title: string; list: ReportDays[] }) {
  return (
    <div>
      <h3 className="text-[15px] font-semibold text-navy-900">{title}</h3>
      <ul className="mt-2 divide-y divide-navy-900/8">
        {list.map((d) => (
          <li key={d.from} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-[14.5px] text-navy-900">{d.label}</span>
            <span className="flex gap-2">
              <a href={`/api/admin/report?kind=${d.kind}&from=${d.from}`} aria-label={`Download the report for ${d.label}`} className={`${btnGhost} !px-4 !py-2`}>Download</a>
              <form action={emailReportNow}>
                <input type="hidden" name="kind" value={d.kind} />
                <input type="hidden" name="from" value={d.from} />
                <button aria-label={`Email the team the report for ${d.label}`} className={`${btnGhost} !px-4 !py-2`}>Email it</button>
              </form>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Automations({ searchParams }: PageProps<"/admin/automations">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [s, log, orgs, content] = await Promise.all([automationSettings(), listActivity({ target: AUTOMATION, limit: 20 }), allOrgs(), getContent()]);
  const owner = me.role === "owner";
  const told = orgs.filter((o) => o.active && (o.settings.tell_report || o.settings.tell_bill)).length;
  const others: [string, string, string][] = [
    ["Form confirmations", content.settings.emails.sendConfirmation ? "On. Everyone who sends a form gets an email back." : "Off. Switch it on in the website’s email settings.", "/admin/content/settings?section=emails"],
    ["Organisations’ reports and bills", told ? `On for ${count(told, "organisation")}. They’re told when each one is ready.` : "Off. Switch it on for each organisation, in the app under People, then Organisations, then Change settings.", "/connect/orgs"],
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageTitle title="Automations" lead="What AngelCheck does by itself, so nobody has to remember." />
      {param(sp.saved) ? <Notice>{param(sp.saved)}</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}
      {emailConfigured() ? null : <Notice tone="error">Emails aren’t set up yet, so nothing here can be sent.</Notice>}

      <section className={card}>
        <ul className="divide-y divide-navy-900/8">
          {jobs.map((j) => (
            <li key={j.key} className="flex items-start justify-between gap-5 py-4 first:pt-0 last:pb-0">
              <div>
                <h2 className="text-[17px] font-semibold text-navy-900">{j.title}</h2>
                <p className="mt-0.5 max-w-2xl text-[14.5px] text-navy-900/70">{j.text}</p>
                {j.edit ? <Link href={j.edit[1]} className="mt-1 inline-block text-[14px] font-semibold text-navy-700 underline">{j.edit[0]}</Link> : null}
              </div>
              <Switch job={j} on={s[j.key]} can={owner} />
            </li>
          ))}
        </ul>
        {owner ? null : <p className="mt-4 text-[13.5px] text-navy-900/65">Only owners can switch these on or off.</p>}
      </section>

      {owner ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className={card}>
            <h2 className="text-[19px] font-semibold text-navy-900">When checks are due again</h2>
            <p className="mt-1 text-[14px] text-navy-900/65">The law sets no end date for a DBS certificate, so this is your choice. Counted from the date on the certificate, or the day the training was finished.</p>
            <form action={saveRenewals} key={`${s.dbsYears}-${s.trainingYears}`} className="mt-4 space-y-4">
              <Years name="dbsYears" title="DBS check" value={s.dbsYears} />
              <Years name="trainingYears" title="Safeguarding training" value={s.trainingYears} />
              <button className={btnNavy}>Save</button>
            </form>
          </section>
          <section className={card}>
            <h2 className="text-[19px] font-semibold text-navy-900">Clear out old records</h2>
            <p className="mt-1 text-[14px] text-navy-900/65">{s.keepMonths ? `On. Every night, visit notes, photos and messages more than ${monthsLabel(s.keepMonths)} old are deleted.` : "Off. Nothing is deleted until you choose how long to keep records."} The day, length and rating of each visit stay. So does everything about a visit where a worry was raised or nobody answered, with that person’s messages.</p>
            <form action={saveKeeping} key={s.keepMonths} className="mt-4 space-y-4">
              <label className={label}>Delete visit notes, photos and messages after<select name="months" defaultValue={s.keepMonths} className="field mt-1.5">{keepChoices.map((m) => <option key={m} value={m}>{m ? monthsLabel(m) : "Never"}</option>)}</select></label>
              <label className="flex cursor-pointer items-start gap-2 text-[14px] text-navy-900"><input type="checkbox" name="sure" className="mt-0.5 h-4 w-4 shrink-0" /> I know that deleted records can’t be brought back.</label>
              <button className={btnNavy}>Save</button>
            </form>
          </section>
        </div>
      ) : null}

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">Reports</h2>
        <p className="mt-1 text-[14px] text-navy-900/65">Visits, worries, ratings, new families and website requests, next to the week or month before. They hold totals only, never anyone’s name.</p>
        <div className="mt-5 grid gap-8 lg:grid-cols-2">
          <Reports title="Weekly" list={finishedReports("weekly", 6)} />
          <Reports title="Monthly" list={finishedReports("monthly", 6)} />
        </div>
      </section>

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">Set somewhere else</h2>
        <ul className="mt-2 divide-y divide-navy-900/8">
          {others.map(([title, text, href]) => (
            <li key={title} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-navy-900">{title}</p>
                <p className="text-[14px] text-navy-900/70">{text}</p>
              </div>
              <Link href={href} className="text-[14px] font-semibold text-navy-700 underline">Open</Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-[19px] font-semibold text-navy-900">What it did lately</h2>
        {log.length === 0 ? <p className="mt-2 text-[14px] text-navy-900/70">Nothing yet.</p> : null}
        <ul className="mt-3 divide-y divide-navy-900/8 text-[14px]">
          {log.map((a) => (
            <li key={a.id} className="flex flex-wrap gap-x-4 py-2">
              <span className="w-36 text-navy-900/65">{friendlyTime(a.at)}</span>
              <span className="text-navy-900">{a.action}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
