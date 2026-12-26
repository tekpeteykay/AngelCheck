import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/AppIcon";
import { Live } from "@/components/app/client";
import { Avatar, Empty, LinkRow, Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { allOrgs } from "@/lib/app/orgs";
import { people, users, visits } from "@/lib/app/store";
import { addDays, clock, dayKey, ukTime } from "@/lib/app/time";
import { vetLabel, vetState, vettingFor } from "@/lib/app/vetting";
import { firstName } from "@/lib/app/words";

export const metadata: Metadata = { title: "People" };

/** The office's list of visitors, with what each is doing right now, and of clients. */
export default async function Team({ searchParams }: PageProps<"/connect/team">) {
  await requireUser("office");
  const sp = await searchParams;
  const clientsTab = sp.show === "clients";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().toLowerCase();
  const today = dayKey();
  const [staff, day, clients, folk, bodies] = await Promise.all([
    users.list({ eq: { role: "staff" }, order: ["name", "asc"] }),
    visits.list({ gte: { starts_at: ukTime(today, "00:00").toISOString() }, lt: { starts_at: ukTime(addDays(today, 1), "00:00").toISOString() }, order: ["starts_at", "asc"] }),
    users.list({ eq: { role: "client" }, order: ["name", "asc"] }),
    people.list({ eq: { archived: false }, order: ["name", "asc"] }),
    allOrgs(),
  ]);
  const vets = await vettingFor(staff.map((u) => u.id));
  const doing = (id: string) => {
    const state = vetState(vets.get(id)!);
    if (state !== "approved") return { live: false, text: vetLabel[state] };
    const mine = day.filter((v) => v.staff_id === id && v.status !== "cancelled");
    const name = (v: (typeof day)[number]) => firstName(folk.find((p) => p.id === v.person_id)?.name ?? "someone");
    const now = mine.find((v) => v.status === "arrived");
    const way = mine.find((v) => v.status === "on_way");
    const next = mine.find((v) => v.status === "confirmed");
    if (now) return { live: true, text: `With ${name(now)} now` };
    if (way) return { live: true, text: `On the way to ${name(way)}` };
    if (next) return { live: false, text: `Next: ${name(next)} at ${clock(next.starts_at)}` };
    return { live: false, text: mine.length ? "Finished for today" : "No visits today" };
  };
  const hit = (...w: (string | null)[]) => !q || w.some((x) => x?.toLowerCase().includes(q));
  const tab = (on: boolean) => `inline-flex min-h-12 items-center justify-center rounded-full text-[15.5px] font-semibold ${on ? "bg-pick text-white" : "text-fg/75"}`;
  const shownStaff = staff.filter((u) => hit(u.name, u.email));
  const shownClients = clients.filter((c) => hit(c.name, c.email, ...folk.filter((p) => p.owner_id === c.id).map((p) => p.name)));
  return (
    <main className="cx-page cx-page-wide">
      <Live every={20} />
      <Top title="People" right={<Link href={clientsTab ? "/connect/clients/new" : "/connect/visitors/new"} data-guide="add" className="btn btn-sm btn-lime"><AppIcon name="plus" size={18} /> {clientsTab ? "Client" : "Visitor"}</Link>} />
      <div className="cx-in space-y-4">
        <nav aria-label="Visitors or clients" data-guide="tabs" className="grid grid-cols-2 rounded-full bg-card/60 p-1"><Link href="/connect/team" aria-current={!clientsTab ? "page" : undefined} className={tab(!clientsTab)}>Visitors</Link><Link href="/connect/team?show=clients" aria-current={clientsTab ? "page" : undefined} className={tab(clientsTab)}>Clients</Link></nav>
        <form data-guide="search" className="relative">{clientsTab ? <input type="hidden" name="show" value="clients" /> : null}<input type="search" name="q" aria-label="Search by name" placeholder="Search by name" defaultValue={q} className="field !pl-12" /><AppIcon name="search" size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg/50" /></form>
        {!clientsTab ? (
          shownStaff.length ? <div className="tray cx-many space-y-2">{shownStaff.map((u) => { const d = doing(u.id); return (
            <Link key={u.id} href={`/connect/visitors/${u.id}`} className={`leaf tap flex items-center gap-3.5 p-3.5 ${u.active ? "" : "opacity-60"}`}>
              <Avatar who={u} size={54} />
              <span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] font-semibold text-fg">{u.name}</span><span className="mt-0.5 flex items-center gap-2 text-[14.5px] text-fg/70">{d.live ? <span className="live-dot" /> : null}{u.active ? d.text : "Switched off"}</span></span>
              <AppIcon name="chevronRight" size={19} className="text-fg/50" />
            </Link>
          ); })}</div> : <Empty icon="people" title={q ? "Nobody found" : "Add your first visitor"} text={q ? "Try a different name." : "They’ll get an email with a link to join."} />
        ) : shownClients.length ? <div className="tray cx-many space-y-2">{shownClients.map((c) => { const own = folk.filter((p) => p.owner_id === c.id); return (
          <Link key={c.id} href={`/connect/clients/${c.id}`} className={`leaf tap flex items-center gap-3.5 p-3.5 ${c.active ? "" : "opacity-60"}`}>
            <Avatar who={c} size={54} />
            <span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] font-semibold text-fg">{c.name || c.email}</span><span className="mt-0.5 block truncate text-[14.5px] text-fg/70">{own.length ? `Looks after ${own.map((p) => firstName(p.name)).join(", ")}` : "Hasn’t added anyone yet"}</span></span>
            <AppIcon name="chevronRight" size={19} className="text-fg/50" />
          </Link>
        ); })}</div> : <Empty icon="people" title={q ? "Nobody found" : "No clients yet"} text={q ? "Try a different name." : "Families show here when they sign in, or you can add one."} />}
        <div className="tray lg:hidden"><LinkRow guide="orgs" href="/connect/orgs" icon="shieldLeaf" title="Organisations" sub={bodies.length ? `${bodies.length} that ${bodies.length === 1 ? "refers" : "refer"} people to us` : "Councils, charities and others that refer people to us"} /></div>
      </div>
    </main>
  );
}
