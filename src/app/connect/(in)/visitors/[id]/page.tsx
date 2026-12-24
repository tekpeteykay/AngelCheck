import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setActive, setPhoto } from "../../../actions";
import { AppIcon } from "@/components/app/AppIcon";
import { ActionButton, PhotoButton } from "@/components/app/client";
import { Avatar, Heading, LinkRow, RatingPill, Top, VisitRow } from "@/components/app/kit";
import { EditVisitor } from "@/components/app/VisitorForm";
import { LiquidButton } from "@/components/LiquidButton";
import { requireUser } from "@/lib/app/auth";
import { users } from "@/lib/app/store";
import { dayNames, nowMs } from "@/lib/app/time";
import { staffStats, viewVisits, visitorsOf, visitsFor } from "@/lib/app/visits";
import { visits } from "@/lib/app/store";
import { missingChecks, vetLabel, vetState, vettingOf } from "@/lib/app/vetting";
import { firstName, vetChecks } from "@/lib/app/words";

export const metadata: Metadata = { title: "Visitor" };

export default async function VisitorPage({ params }: PageProps<"/connect/visitors/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const u = await users.get(id);
  if (u?.role !== "staff") notFound();
  // Families can open the profile of anyone who has visited or is about to; visitors only their own.
  if (me.role === "staff" ? me.id !== id : me.role === "client" && !(await visitorsOf(me)).some((x) => x.id === id)) notFound();
  const stats = await staffStats(id);
  const office = me.role === "office";
  const vet = await vettingOf(id);
  const state = vetState(vet);
  const edit = office || me.id === id;
  const day = 86400_000;
  const from = new Date(nowMs() - 2 * day).toISOString();
  const rows = office ? await visits.list({ eq: { staff_id: id }, gte: { starts_at: from }, order: ["starts_at", "asc"], limit: 12 }) : me.role === "client" ? (await visitsFor(me, { from: nowMs() - 180 * day })).filter((v) => v.staff_id === id) : [];
  const theirs = (await viewVisits(rows, me)).filter((v) => v.status !== "cancelled");
  const first = firstName(u.name);
  const { about, interests = [], languages = [], checks = [], days = [] } = u.profile;
  const face = <Avatar who={u} size={124} className="ring-4 ring-white/80" />;
  return (
    <main className="cx-page">
      <Top title="" back={office ? "/connect/team" : me.id === id ? "/connect/you" : "/connect"} right={edit ? <EditVisitor user={{ id, name: u.name, phone: u.phone ?? "", profile: u.profile }} office={office} /> : null} />
      <div className="cx-in space-y-5">
        <section className="mist-navy flex flex-col items-center rounded-[2.2rem] px-5 pb-6 pt-8 text-center">
          {edit ? <PhotoButton save={setPhoto.bind(null, "u", id)}>{face}</PhotoButton> : face}
          <h1 className="mt-4 text-[29px] font-semibold leading-tight">{u.name}</h1>
          <p className="mb-4 mt-1 text-[15.5px] text-white/80">{!u.active ? "Switched off" : state === "approved" ? "AngelCheck visitor" : "Being checked"}</p>
          <RatingPill rating={stats.rating} count={stats.ratings} />
          {me.role === "client" && u.active && state === "approved" ? <div className="mt-5"><LiquidButton href={`/connect/book?staff=${id}`}>Ask for {first}</LiquidButton></div> : null}
        </section>
        {office ? (
          <div className="grid grid-cols-2 gap-2.5">{u.phone ? <a href={`tel:${u.phone}`} className="btn btn-white"><AppIcon name="phone" size={19} /> Call</a> : null}<a href={`mailto:${u.email}`} className="btn btn-white"><AppIcon name="mail" size={19} /> Email</a></div>
        ) : null}
        {office ? <div className="tray"><LinkRow href={`/connect/visitors/${id}/checks`} icon="badge" title="Checks and approval" sub={`${vetLabel[state]}. ${vetChecks.length - missingChecks(vet).length} of ${vetChecks.length} done.`} /></div> : null}
        {about ? <section className="glass rounded-[1.9rem] p-5"><h2 className="text-[18.5px] font-semibold text-navy-900">Hello, I’m {first}</h2><p className="mt-2 whitespace-pre-line text-[16.5px] leading-relaxed text-navy-900/85">{about}</p></section> : me.id === id ? <p className="mist-lime rounded-[1.7rem] p-4 text-[15.5px] text-navy-900">Families love to know who’s coming. Tap Edit and say a little about yourself.</p> : null}
        {checks.length ? (
          <section className="mist-lime rounded-[1.9rem] p-5 text-navy-900">
            <h2 className="mb-3 text-[18.5px] font-semibold">Checked by AngelCheck</h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5">{checks.map((c) => <li key={c} className="flex items-center gap-2 text-[15px] font-medium leading-tight"><span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-800 text-lime-400"><AppIcon name="tick" size={14} /></span>{c}</li>)}</ul>
          </section>
        ) : null}
        {interests.length || languages.length || (edit && days.length) ? (
          <section className="glass space-y-4 rounded-[1.9rem] p-5">
            <Words title="Enjoys" list={interests} /><Words title="Speaks" list={languages} />
            {edit ? <Words title="Usually works" list={days.map((d) => dayNames[d - 1])} /> : null}
          </section>
        ) : null}
        <p className="text-center text-[15px] text-navy-900/70">{stats.visits} {stats.visits === 1 ? "visit" : "visits"} with AngelCheck</p>
        {theirs.length ? <section><Heading>{office ? "Visits" : `Your visits with ${first}`}</Heading><div className="tray space-y-2">{(office ? theirs : [...theirs].reverse().slice(0, 8)).map((v) => <VisitRow key={v.id} v={v} show={office ? "both" : "person"} />)}</div></section> : null}
        {office ? (u.active ? <ActionButton tone="line" className="w-full !text-[#a02026]" run={setActive.bind(null, id, false)} sure={{ title: `Switch off ${first}’s access?`, text: `${first} will be signed out straight away and can’t be given visits.`, yes: "Switch off" }}>Switch off access</ActionButton> : <ActionButton className="w-full" run={setActive.bind(null, id, true)}>Switch access back on</ActionButton>) : null}
      </div>
    </main>
  );
}

function Words({ title, list }: { title: string; list: string[] }) {
  if (!list.length) return null;
  return <div><h2 className="mb-2 text-[15px] font-semibold text-navy-900">{title}</h2><p className="flex flex-wrap gap-1.5">{list.map((x) => <span key={x} className="rounded-full bg-white px-3.5 py-1.5 text-[14.5px] text-navy-900">{x}</span>)}</p></div>;
}
