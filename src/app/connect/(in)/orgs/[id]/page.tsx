import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading, LinkRow, Top } from "@/components/app/kit";
import { BillView } from "@/components/app/org/BillView";
import { LookButton, OrgAccess, OrgSettingsForm, OrgTeam, PaidButton } from "@/components/app/org/OfficeOrg";
import { requireUser } from "@/lib/app/auth";
import { billData } from "@/lib/app/org-bill";
import { billings, count, fundings, money, orgKinds, referralLabel, sharingRules, visitLengths } from "@/lib/app/org-words";
import { getOrg, orgPeople, referralsOf } from "@/lib/app/orgs";
import { ago, friendlyTime } from "@/lib/app/time";

export const metadata: Metadata = { title: "Organisation" };

export default async function OrgPage({ params, searchParams }: PageProps<"/connect/orgs/[id]">) {
  const me = await requireUser("office");
  const org = await getOrg((await params).id);
  if (!org) notFound();
  const view = { me, org, mode: "preview" as const };
  const asked = (await searchParams).bill;
  const [team, list, { periods, bill }] = await Promise.all([orgPeople(org.id), referralsOf(view), billData(view, typeof asked === "string" ? asked : "")]);
  const s = org.settings;
  const priced = visitLengths.filter((m) => s.rates[m] !== undefined);
  const facts: [string, string][] = [
    ["They pay", billings.find((b) => b.value === s.billing)!.each],
    ["Prices", priced.length ? priced.map((m) => `${m} min ${money(s.rates[m])}`).join(", ") : "Not set yet"],
    ["No answer at the door", s.charge_no_answer ? "Charged" : "Not charged"],
    ["Order number", s.po || "None"],
    ["Money comes from", fundings.find((x) => x.value === s.funding)!.label],
    ["Visits without sharing", sharingRules.find((x) => x.value === s.without_sharing)!.label],
    ["See how people felt", s.wellbeing ? "Yes, if the person agreed" : "No"],
    ["Told by themselves", [s.tell_report && "Monthly report", s.tell_bill && "New bills"].filter(Boolean).join(", ") || "Nothing"],
    ["Call if we’re worried", [s.contact_name, s.contact_phone].filter(Boolean).join(", ") || "Not set yet"],
  ];
  const order = { new: 0, accepted: 1, declined: 2, ended: 3 };
  const folk = [...list].sort((a, b) => order[a.status] - order[b.status]);
  return (
    <main className="cx-page cx-page-wide">
      <Top title={org.name} sub={orgKinds.find((k) => k.value === org.kind)?.label} back="/connect/orgs" />
      <div className="cx-split space-y-7">
        <div className="cx-in space-y-7">
        {!org.active ? <p className="rounded-[1.6rem] bg-warn p-4 text-[15.5px] font-medium text-warn-fg">Their access is switched off.</p> : null}
        <section>
          <Heading>People they’ve referred</Heading>
          {folk.length ? <div className="tray space-y-2">{folk.map((r) => <LinkRow key={r.id} href={`/connect/referrals/${r.id}`} icon={r.status === "new" ? "clock" : "person"} title={r.details.name} sub={referralLabel[r.status === "new" ? "new" : r.status].replace("Waiting for AngelCheck", "New, waiting for your answer")} />)}</div> : <p className="glass rounded-[1.7rem] p-5 text-[15.5px] text-fg/75">Nobody yet. They refer people from their own screens.</p>}
        </section>
        <section><Heading>Who can sign in</Heading><OrgTeam orgId={org.id} team={team.map((u) => ({ id: u.id, name: u.name, email: u.email, seen: u.last_seen_at ? `Last here: ${ago(u.last_seen_at).toLowerCase()}` : "Hasn’t signed in yet" }))} /></section>
        <section data-guide="settings" className="glass rounded-[1.9rem] p-5">
          <h2 className="text-[18.5px] font-semibold text-fg">Settings</h2>
          <dl className="mb-5 mt-3 space-y-3">{facts.map(([k, v]) => <div key={k}><dt className="text-[13.5px] text-fg/65">{k}</dt><dd className="text-[16px] leading-snug text-fg">{v}</dd></div>)}</dl>
          <div className="flex flex-wrap gap-2"><OrgSettingsForm key={org.rev} org={org} />{org.active ? <LookButton which={org.id} /> : null}</div>
        </section>
        </div>
        <div className="cx-in space-y-7 empty:hidden">
        {bill ? <section className="space-y-4"><BillView small org={org} bill={bill} periods={periods} base={`/connect/orgs/${org.id}`} action={bill.paid || (bill.visits && !bill.open) ? <PaidButton org={org.id} from={bill.period.from} paid={!!bill.paid} /> : null} /></section> : null}
        <details className="glass rounded-[1.9rem] px-5 py-2 text-[14.5px] text-fg/75"><summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-fg">History, {count(org.log.length, "change")}</summary><ul className="space-y-2 pb-3">{[...org.log].reverse().map((l, i) => <li key={i}><span className="block text-fg">{l.what}</span>{l.by}, {friendlyTime(l.at)}</li>)}</ul></details>
        <OrgAccess id={org.id} active={org.active} />
        </div>
      </div>
    </main>
  );
}
