import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/AppIcon";
import { Live, Outside, YourTime } from "@/components/app/client";
import { ClientVisitButtons, PayButton, RateVisit } from "@/components/app/ClientVisit";
import { Avatar, Cover, Fact, photoUrl, Stars, Status, StepBars, Timeline } from "@/components/app/kit";
import { AssignVisitor, CheckUpdate, type Choice } from "@/components/app/OfficeVisit";
import { StaffVisit } from "@/components/app/StaffVisit";
import { requireUser } from "@/lib/app/auth";
import { users, visits, type Person, type Visit } from "@/lib/app/store";
import { addDays, clock, dayKey, longDay, ukTime, weekday } from "@/lib/app/time";
import { mini, viewVisits, visitFor } from "@/lib/app/visits";
import { firstName, liveStatuses, minutesLabel, moodLabel } from "@/lib/app/words";

export const metadata: Metadata = { title: "Visit" };

export default async function VisitPage({ params, searchParams }: PageProps<"/connect/visits/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const found = await visitFor(me, id);
  if (!found) notFound();
  const { visit, access } = found;
  const [v] = await viewVisits([visit], me);
  if (!v) notFound();
  const { person } = access;
  const live = liveStatuses.includes(v.status);
  const open = v.status === "requested" || v.status === "confirmed";
  const doneTasks = v.tasks.filter((t) => t.done_at).length;

  return (
    <main className="cx-page !px-0">
      {me.role !== "staff" ? <Live every={live ? 8 : 30} /> : null}
      <div className="melt flex min-h-[23rem] flex-col justify-between !rounded-t-none rounded-b-[2.4rem] px-[1.15rem] pb-6" style={{ "--melt": "36%" } as React.CSSProperties}>
        <Cover src={v.cover} priority />
        <div className="cx-top flex items-center justify-between">
          <Link href={me.role === "client" ? "/connect" : "/connect/visits"} aria-label="Back" className="glass-chip tap inline-flex h-11 w-11 items-center justify-center rounded-full"><AppIcon name="chevronLeft" size={22} /></Link>
          <Status status={v.status} late={v.late} glass />
        </div>
        <div className="cx-in">
          <span className="mb-3 flex -space-x-3">
            <Avatar who={v.person} size={56} className="ring-[3px] ring-white/80" />
            {v.staff ? <Avatar who={v.staff} size={56} className="ring-[3px] ring-white/80" /> : null}
          </span>
          <h1 className="text-[29px] font-semibold leading-[1.12]">{v.title}</h1>
          <p className="mt-1.5 text-[16.5px] text-white/90">{longDay(v.starts_at)}, {clock(v.starts_at)}</p>
          {me.role === "client" ? <span className="text-white"><YourTime at={v.starts_at} /></span> : null}
          <div className="mt-5"><StepBars status={v.status} dark /></div>
        </div>
      </div>

      <div className="cx-in space-y-4 px-[1.15rem] pt-5">
        {sp.new || sp.paid ? (
          <div className="mist-lime flex items-center gap-3.5 rounded-[1.7rem] p-4 text-navy-900">
            <span className="draw-tick inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/75"><AppIcon name="tick" size={26} /></span>
            <p className="text-[15.5px] leading-snug"><strong className="font-semibold">{sp.paid ? "Paid, thank you." : "Your booking is in."}</strong> {v.status === "requested" ? "We’ll tell you as soon as your visitor is confirmed." : ""}</p>
          </div>
        ) : null}

        {me.role === "staff" ? <StaffVisit v={v} today={dayKey(v.starts_at) === dayKey()} phone={me.phone} /> : null}
        {me.role === "office" ? <OfficePart visit={visit} person={person} /> : null}

        {v.status === "cancelled" ? <Card><p className="text-[15.5px] text-navy-900/75">This visit was cancelled{visit.cancel_reason && me.role !== "staff" ? `: “${visit.cancel_reason}”` : ""}.{v.payment === "paid" ? " Our team will be in touch about your payment." : ""}</p></Card> : null}
        {v.status === "no_answer" && me.role === "client" ? <Card><p className="text-[16px] leading-relaxed text-navy-900">There was no answer at the door. Our team is looking into it and will be in touch with you. If you have news of {v.person.first}, please send us a message.</p></Card> : null}
        {me.role === "client" && v.payment === "due" && v.status !== "cancelled" ? <PayButton token={v.payToken!} back={`/connect/visits/${v.id}`} /> : null}

        {v.update && me.role !== "office" ? (
          <section className="mist-lime rounded-[2rem] p-5 text-navy-900">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/75"><AppIcon name={v.update.mood} size={32} /></span>
              <h2 className="text-[21px] font-semibold leading-tight">{moodLabel(v.update.mood)}</h2>
            </div>
            <p className="mt-4 whitespace-pre-line text-[17px] leading-relaxed">{v.update.note}</p>
            <Photos names={v.update.photos} />
            {v.staff ? <p className="mt-4 text-[14.5px] font-medium text-navy-900/75">From {v.staff.first}</p> : null}
          </section>
        ) : null}
        {me.role === "client" && v.status === "finished" && v.update && v.staff ? <RateVisit id={v.id} staff={v.staff.first} rating={v.rating} /> : null}

        {me.role !== "staff" && v.status !== "cancelled" && v.status !== "no_answer" ? <Card title="How it’s going"><Timeline v={v} /></Card> : null}

        {v.tasks.length && !(me.role === "staff" && v.status === "arrived") ? (
          <Card title={live || v.status === "finished" ? `${doneTasks} of ${v.tasks.length} things done` : "The plan"}>
            <ul className="space-y-1">
              {v.tasks.map((t, i) => (
                <li key={i} className="flex min-h-11 items-center gap-3 text-[16px] text-navy-900">
                  <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${t.done_at ? "bg-lime-500" : "border-2 border-navy-900/20"}`}>{t.done_at ? <AppIcon name="tick" size={15} /> : null}</span>
                  <span className="flex-1">{t.label}</span>
                  {t.done_at && live ? <span className="text-[13.5px] tabular-nums text-navy-900/55">{clock(t.done_at)}</span> : null}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {v.staff && me.role !== "staff" ? (
          <Link href={`/connect/visitors/${v.staff.id}`} className="glass tap flex items-center gap-4 rounded-[1.9rem] p-4">
            <Avatar who={v.staff} size={62} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] text-navy-900/65">{me.role === "office" ? "Visitor" : "Your visitor"}</span>
              <span className="block truncate font-display text-[19px] font-semibold text-navy-900">{v.staff.name}</span>
            </span>
            <span className="text-[14.5px] font-semibold text-navy-700">See profile</span>
          </Link>
        ) : null}

        <Card>
          <div className="divide-y divide-navy-900/[0.07]">
            <Fact icon="clock" label="How long">{minutesLabel(v.minutes)}{v.repeats ? ", part of regular visits" : ""}</Fact>
            {me.role !== "staff" || dayKey(v.starts_at) >= addDays(dayKey(), -1) ? <Fact icon="pin" label="Where">{[person.address_line, person.town, person.postcode].filter(Boolean).join(", ")}</Fact> : null}
            {v.ask ? <Fact icon="chat" label={me.role === "client" ? "Your note" : "Note from the family"}>{v.ask}</Fact> : null}
            {me.role === "staff" ? <StaffFacts person={person} visit={visit} /> : null}
            {me.role !== "staff" ? <Fact icon="badge" label="Booking number">{v.ref}{v.payment === "paid" ? " · Paid" : v.payment === "plan" ? " · Part of a plan" : v.payment === "due" ? " · Not paid yet" : ""}</Fact> : null}
            {me.role !== "client" && v.rating ? <Fact icon="star" label="Family’s rating"><Stars value={v.rating} />{visit.rating_note && me.role === "office" ? <p className="mt-1">“{visit.rating_note}”</p> : null}</Fact> : null}
          </div>
        </Card>

        {me.role !== "staff" && open && access.canBook ? <ClientVisitButtons id={v.id} date={dayKey(v.starts_at)} time={clock(v.starts_at)} office={me.role === "office"} name={v.person.first} /> : null}
        <Link href={`/connect/messages/${person.id}`} className="btn btn-white w-full"><AppIcon name="chat" size={20} /> Send a message</Link>
        {me.role === "client" ? <p className="px-3 text-center text-[13.5px] leading-snug text-navy-900/65">AngelCheck isn’t an emergency service. If someone is in danger, <a href="tel:999" className="font-semibold underline">call 999</a>.</p> : null}
      </div>
    </main>
  );
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-[1.9rem] p-5">
      {title ? <h2 className="mb-4 text-[18.5px] font-semibold text-navy-900">{title}</h2> : null}
      {children}
    </section>
  );
}

function Photos({ names }: { names: string[] }) {
  if (!names.length) return null;
  return (
    <div className={`mt-4 grid gap-2 ${names.length > 1 ? "grid-cols-2" : ""}`}>
      {names.map((n) => (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img key={n} src={photoUrl(n)} alt="From the visit" className="aspect-[4/3] w-full rounded-[1.3rem] object-cover" />
      ))}
    </div>
  );
}

/** What a visitor needs at the door. How to get in is shown only on the day itself. */
function StaffFacts({ person, visit }: { person: Person; visit: Visit }) {
  const today = dayKey(visit.starts_at) === dayKey();
  const map = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([person.address_line, person.town, person.postcode].join(", "))}`;
  return (
    <>
      {today ? (
        <div className="flex flex-wrap gap-2 py-3">
          <Outside href={map} className="btn btn-sm btn-navy"><AppIcon name="pinCheck" size={17} /> Directions</Outside>
          {person.phone ? <a href={`tel:${person.phone}`} className="btn btn-sm btn-line"><AppIcon name="phone" size={17} /> Call {firstName(person.name)}</a> : null}
        </div>
      ) : null}
      {person.entry_notes ? <Fact icon="keyhouse" label="Getting in">{today ? person.entry_notes : "You’ll see this on the day of the visit."}</Fact> : null}
      {person.likes ? <Fact icon="teacup" label={`What ${firstName(person.name)} enjoys`}>{person.likes}</Fact> : null}
      {person.good_to_know ? <Fact icon="heartCheck" label="Good to know">{person.good_to_know}</Fact> : null}
      {today && person.emergency_phone ? <Fact icon="phone" label={`Emergency contact${person.emergency_name ? `: ${person.emergency_name}` : ""}`}><a href={`tel:${person.emergency_phone}`} className="font-semibold underline">{person.emergency_phone}</a></Fact> : null}
    </>
  );
}

async function OfficePart({ visit, person }: { visit: Visit; person: Person }) {
  const day = dayKey(visit.starts_at);
  const [team, sameDay, owner, wanted] = await Promise.all([
    users.list({ eq: { role: "staff", active: true }, order: ["name", "asc"] }),
    visits.list({ gte: { starts_at: ukTime(day, "00:00").toISOString() }, lt: { starts_at: ukTime(addDays(day, 1), "00:00").toISOString() }, order: ["starts_at", "asc"] }),
    users.get(person.owner_id),
    users.get(visit.want_staff_id),
  ]);
  const from = Date.parse(visit.starts_at);
  const to = from + visit.minutes * 60_000;
  const choices: Choice[] = team
    .map((u) => {
      const busy = sameDay.filter((x) => x.staff_id === u.id && x.id !== visit.id && x.status !== "cancelled");
      // Half an hour either side leaves time to travel.
      const clash = busy.find((x) => Date.parse(x.starts_at) < to + 30 * 60_000 && Date.parse(x.starts_at) + x.minutes * 60_000 > from - 30 * 60_000);
      const off = !!u.profile.days?.length && !u.profile.days.includes(weekday(day));
      return { ...mini(u), note: clash ? `Has a visit at ${clock(clash.starts_at)}` : off ? "Doesn’t usually work this day" : busy.length ? `${busy.length} other ${busy.length === 1 ? "visit" : "visits"} that day` : "Free all day", ok: !clash && !off, asked: u.id === visit.want_staff_id };
    })
    .sort((a, b) => Number(b.asked) - Number(a.asked) || Number(b.ok) - Number(a.ok));
  const u = visit.update;
  return (
    <>
      {visit.status === "no_answer" || u?.concern ? (
        <section className="rounded-[1.9rem] bg-[#8f1d22] p-5 text-white">
          <h2 className="flex items-center gap-2 text-[18.5px] font-semibold"><AppIcon name="alert" size={22} /> {visit.status === "no_answer" ? "No answer at the door" : "Concern raised"}</h2>
          <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed">{u?.private_note || "No note was left."}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {owner?.phone ? <a href={`tel:${owner.phone}`} className="btn btn-sm btn-white">Call {firstName(owner.name)}</a> : null}
            {person.phone ? <a href={`tel:${person.phone}`} className="btn btn-sm btn-line-light">Call {firstName(person.name)}</a> : null}
            {person.emergency_phone ? <a href={`tel:${person.emergency_phone}`} className="btn btn-sm btn-line-light">Call emergency contact</a> : null}
          </div>
        </section>
      ) : null}
      {visit.status === "requested" || visit.status === "confirmed" ? <AssignVisitor id={visit.id} choices={choices} current={visit.staff_id} asked={wanted ? firstName(wanted.name) : null} /> : null}
      {visit.status === "finished" && u ? (
        <CheckUpdate id={visit.id} mood={u.mood} note={u.note} shared={!!visit.update_ok_at} family={owner ? firstName(owner.name) : "the family"}>
          <Photos names={u.photos} />
          {u.private_note && !u.concern ? <p className="mt-4 rounded-2xl bg-[#fff1cf] p-3.5 text-[15px] text-[#5a3e00]"><strong className="font-semibold">For the office only:</strong> {u.private_note}</p> : null}
        </CheckUpdate>
      ) : null}
      {visit.place ? <p className={`rounded-2xl px-4 py-3 text-[14.5px] font-medium ${visit.place.near ? "bg-lime-300/70 text-navy-900" : "bg-[#fde3e3] text-[#8f1d22]"}`}>{visit.place.near ? "Checked in at the right place." : `Checked in ${(visit.place.metres / 1000).toFixed(1)} km from the postcode.`}</p> : null}
    </>
  );
}
