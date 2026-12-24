import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setActive } from "../../../actions";
import { AppIcon } from "@/components/app/AppIcon";
import { ActionButton } from "@/components/app/client";
import { Avatar, Heading, LinkRow, Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { people, users } from "@/lib/app/store";
import { ago } from "@/lib/app/time";
import { plansOf } from "@/lib/app/visits";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: PageProps<"/connect/clients/[id]">) {
  await requireUser("office");
  const { id } = await params;
  const c = await users.get(id);
  if (c?.role !== "client") notFound();
  const [own, plans] = await Promise.all([people.list({ eq: { owner_id: id, archived: false }, order: ["name", "asc"] }), plansOf(c)]);
  return (
    <main className="cx-page">
      <Top title="" back="/connect/team?show=clients" />
      <div className="cx-in space-y-6">
        <div className="text-center"><Avatar who={c} size={100} className="ring-4 ring-white" /><h1 className="mt-4 text-[28px] font-semibold leading-tight text-navy-900">{c.name || c.email}</h1><p className="mt-1 text-[15px] text-navy-900/65">{c.last_seen_at ? `Last here: ${ago(c.last_seen_at).toLowerCase()}` : "Hasn’t signed in yet"}</p></div>
        <div className="grid grid-cols-2 gap-2.5">{c.phone ? <a href={`tel:${c.phone}`} className="btn btn-white"><AppIcon name="phone" size={19} /> Call</a> : null}<a href={`mailto:${c.email}`} className="btn btn-white"><AppIcon name="mail" size={19} /> Email</a></div>
        <section><Heading>Looks after</Heading><div className="tray space-y-2">
          {own.map((p) => <Link key={p.id} href={`/connect/family/${p.id}`} className="leaf tap flex items-center gap-3.5 p-3.5"><Avatar who={p} size={52} /><span className="min-w-0 flex-1"><span className="block truncate font-display text-[17px] font-semibold text-navy-900">{p.name}</span><span className="block text-[14.5px] text-navy-900/65">{[p.relationship, p.town].filter(Boolean).join(" · ")}</span></span><AppIcon name="chevronRight" size={19} className="text-navy-900/50" /></Link>)}
          <LinkRow href={`/connect/family/new?owner=${id}`} icon="plus" title="Add someone" />
        </div></section>
        {plans.length ? <section><Heading>Plan</Heading><div className="tray space-y-2">{plans.map((p) => <div key={p.token} className="leaf p-4"><p className="font-display text-[17px] font-semibold text-navy-900">{p.name}</p><p className="text-[14.5px] text-navy-900/70">{p.used} of {p.total} visits booked these 4 weeks{p.status === "past_due" ? ". Last payment failed." : ""}</p></div>)}</div></section> : null}
        {c.active ? <ActionButton tone="line" className="w-full !text-[#a02026]" run={setActive.bind(null, id, false)} sure={{ title: "Switch off this account?", text: "They’ll be signed out and can’t get back in. Their visits stay in the diary.", yes: "Switch off" }}>Switch off access</ActionButton> : <ActionButton className="w-full" run={setActive.bind(null, id, true)}>Switch access back on</ActionButton>}
      </div>
    </main>
  );
}
