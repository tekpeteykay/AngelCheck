import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { archivePerson, pauseSeries, setPhoto, startSeries } from "../../../actions";
import { AppIcon } from "@/components/app/AppIcon";
import { PayButton } from "@/components/app/ClientVisit";
import { ActionButton, PhotoButton } from "@/components/app/client";
import { EditPerson, Sharing } from "@/components/app/FamilyParts";
import { Avatar, Fact, Heading, Top, VisitRow } from "@/components/app/kit";
import { LiquidButton } from "@/components/LiquidButton";
import { requireUser } from "@/lib/app/auth";
import { family, series, users } from "@/lib/app/store";
import { dayNames, nowMs } from "@/lib/app/time";
import { personFor, viewVisits, visitsFor } from "@/lib/app/visits";
import { firstName, minutesLabel, moodLabel } from "@/lib/app/words";
import { getPaymentLink, getPlans } from "@/lib/db";

export const metadata: Metadata = { title: "Profile" };

export default async function PersonPage({ params, searchParams }: PageProps<"/connect/family/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const found = await personFor(me, id);
  if (!found || me.role === "staff") notFound();
  const { person, mine, canBook } = found;
  const edit = mine || me.role === "office";
  const day = 86400_000;
  const [rows, shared, regular, plans, owner] = await Promise.all([
    visitsFor(me, { personId: id, from: nowMs() - 120 * day, to: nowMs() + 60 * day }),
    family.list({ eq: { person_id: id }, order: ["created_at", "asc"] }),
    series.list({ eq: { person_id: id } }),
    getPlans({ includeDeleted: true }),
    users.get(person.owner_id),
  ]);
  const all = await viewVisits(rows, me);
  const ahead = all.filter((v) => ["requested", "confirmed", "on_way", "arrived"].includes(v.status) && Date.parse(v.starts_at) > nowMs() - 6 * 3600_000);
  const past = all.filter((v) => v.status === "finished").reverse();
  const moods = past.filter((v) => v.update).slice(0, 5).reverse();
  const links = await Promise.all(regular.map((s) => getPaymentLink(s.pay_token)));
  const first = firstName(person.name);
  const face = <Avatar who={person} size={116} className="ring-4 ring-white" />;
  return (
    <main className="cx-page">
      <Top title="" back={me.role === "office" ? "/connect/team" : "/connect"} right={edit ? <EditPerson person={person} start={sp.edit === "1"} next={sp.next === "book" ? "book" : ""} /> : null} />
      <div className="cx-in space-y-6">
        <div className="flex flex-col items-center text-center">
          {edit ? <PhotoButton save={setPhoto.bind(null, "p", id)}>{face}</PhotoButton> : face}
          <h1 className="mt-4 text-[29px] font-semibold leading-tight text-navy-900">{person.name}</h1>
          <p className="mt-1 text-[15.5px] text-navy-900/65">{[mine || me.role === "office" ? person.relationship : "", person.town].filter(Boolean).join(" · ")}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {canBook ? <LiquidButton href={`/connect/book?who=${id}`}>Book a visit</LiquidButton> : null}
            <Link href={`/connect/messages/${id}`} className="btn btn-white !min-h-12"><AppIcon name="chat" size={19} /> Message</Link>
          </div>
        </div>

        {sp.new || sp.paid ? <p className="mist-lime rounded-[1.7rem] p-4 text-center text-[15.5px] font-medium text-navy-900">{sp.paid ? "Paid, thank you. The visits are in your diary." : "Your booking is in. One step left before the visits start."}</p> : null}

        {moods.length > 1 ? (
          <section className="mist-lime rounded-[2rem] p-5 text-navy-900">
            <h2 className="text-[18.5px] font-semibold">How {first} has been</h2>
            <ol className="mt-4 flex justify-between gap-1">
              {moods.map((v) => (
                <li key={v.id} className="flex flex-1 flex-col items-center gap-1.5">
                  <Link href={`/connect/visits/${v.id}`} aria-label={`${moodLabel(v.update!.mood)}, ${v.starts_at.slice(0, 10)}`} className="tap inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/75"><AppIcon name={v.update!.mood} size={27} /></Link>
                  <span className="text-[12.5px] text-navy-900/70">{Number(v.starts_at.slice(8, 10))} {new Date(v.starts_at).toLocaleDateString("en-GB", { month: "short", timeZone: "Europe/London" })}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {regular.map((s, i) => {
          const link = links[i];
          const plan = plans.find((p) => p.id === s.plan_id);
          if (!link || link.status === "cancelled" || link.status === "refunded") return null;
          const due = link.status === "pending";
          return (
            <section key={s.id} className="space-y-3">
              <div className="glass rounded-[2rem] p-5">
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-800 text-lime-400"><AppIcon name="repeat" size={23} /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[18.5px] font-semibold text-navy-900">Regular visits</h2>
                    <p className="text-[14.5px] leading-snug text-navy-900/70">{s.days.length === 5 ? "Every weekday" : s.days.map((d) => dayNames[d - 1]).join(" and ")} at {s.time}{s.every_weeks > 1 ? `, every ${s.every_weeks} weeks` : ""}. {minutesLabel(s.minutes)} each.</p>
                  </div>
                </div>
                {!due && canBook ? (
                  <div className="mt-4">
                    {s.paused ? <ActionButton tone="navy" sm run={pauseSeries.bind(null, s.id, false)}>Start visits again</ActionButton> : <ActionButton tone="line" sm run={pauseSeries.bind(null, s.id, true)} sure={{ title: "Pause regular visits?", text: `We’ll cancel ${first}’s upcoming regular visits until you start them again. This doesn’t stop your ${plan?.name ?? ""} plan payments. You can change those under You.`, yes: "Pause visits" }}>Pause visits</ActionButton>}
                  </div>
                ) : null}
                {due && me.role === "office" ? (
                  <div className="mt-4"><p className="mb-3 text-[14.5px] text-navy-900/70">Not paid online yet. If payment has been arranged another way, you can add the next 4 weeks of visits.</p><ActionButton sm run={startSeries.bind(null, s.id)}>Add the visits</ActionButton></div>
                ) : null}
              </div>
              {due && link.customer_email === me.email ? <PayButton token={link.token} back={`/connect/family/${id}`} /> : null}
            </section>
          );
        })}

        {ahead.length ? <section><Heading>Coming up</Heading><div className="tray space-y-2">{ahead.slice(0, 6).map((v) => <VisitRow key={v.id} v={v} />)}</div></section> : null}
        {past.length ? <section><Heading>Past visits</Heading><div className="tray space-y-2">{past.slice(0, 8).map((v) => <VisitRow key={v.id} v={v} />)}</div></section> : null}

        {edit ? (
          <section className="glass divide-y divide-navy-900/[0.07] rounded-[1.9rem] px-5 py-2">
            <Fact icon="pin" label="Address">{[person.address_line, person.town, person.postcode].filter(Boolean).join(", ")}</Fact>
            {person.phone ? <Fact icon="phone" label="Phone"><a href={`tel:${person.phone}`} className="underline">{person.phone}</a></Fact> : null}
            {person.likes ? <Fact icon="teacup" label="Enjoys">{person.likes}</Fact> : null}
            {person.good_to_know ? <Fact icon="heartCheck" label="Good to know">{person.good_to_know}</Fact> : null}
            {person.entry_notes ? <Fact icon="keyhouse" label="Getting in">{person.entry_notes}</Fact> : null}
            {person.emergency_phone ? <Fact icon="alert" label="Emergency contact">{person.emergency_name} <a href={`tel:${person.emergency_phone}`} className="underline">{person.emergency_phone}</a></Fact> : null}
            {me.role === "office" && owner ? <Fact icon="person" label="Booked by"><Link href={`/connect/clients/${owner.id}`} className="font-semibold underline">{owner.name}</Link></Fact> : null}
          </section>
        ) : null}

        {mine ? <Sharing personId={id} first={first} list={shared} /> : null}
        {edit ? <ActionButton tone="line" className="w-full !text-[#a02026]" run={archivePerson.bind(null, id)} sure={{ title: `Remove ${first}?`, text: `${first} will no longer show in the app. You can add them again later.`, yes: `Remove ${first}` }}>Remove {first}</ActionButton> : null}
      </div>
    </main>
  );
}
