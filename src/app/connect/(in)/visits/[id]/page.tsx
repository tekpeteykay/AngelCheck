import Link from "next/link";
import { notFound } from "next/navigation";
import { DoneMark } from "@/components/app/DoneMark";
import { AppIcon } from "@/components/app/AppIcon";
import { Live, Outside, YourTime } from "@/components/app/client";
import { FamilyCameraCard, OfficeCameraCard, StaffCamera } from "@/components/app/Camera";
import { MapView } from "@/components/app/MapView";
import { LiveRing } from "@/components/app/LiveRing";
import { ThankYou } from "@/components/app/ThankYou";
import { BackToCard } from "@/components/app/VisitCard";
import { ClientVisitButtons, PayButton, RateVisit } from "@/components/app/ClientVisit";
import { Avatar, Cover, Fact, Stars, Status, StepBars, Timeline } from "@/components/app/kit";
import { AssignVisitor, CheckUpdate, CloseVisit, Offers } from "@/components/app/OfficeVisit";
import { withParts } from "@/components/app/parts";
import { PushCard } from "@/components/app/PushToggle";
import { AddNote, NoteToCheck } from "@/components/app/VisitNotes";
import { StaffVisit } from "@/components/app/StaffVisit";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { answerBy, cameraCheckOf, cameraJobs, cameraOf, checkState, familyView, isOn } from "@/lib/app/camera";
import { FollowUpCard } from "@/components/app/FollowUp";
import { dueToEnd, followUpsFor, viewFollowUps } from "@/lib/app/followups";
import { choicesFor } from "@/lib/app/offers";
import { appKeys, appSettings, cameraSettings, users, type AppUser, type Camera, type CameraSettings, type Person, type Visit, type VisitNote } from "@/lib/app/store";
import { addDays, clock, dayKey, friendlyTime, listOf, longDay, nowMs } from "@/lib/app/time";
import { heartFor, thankedBy } from "@/lib/app/thanks";
import { canAddNote, notesOn } from "@/lib/app/visit-notes";
import { ringOf, viewVisits, visitFor } from "@/lib/app/visits";
import { delayReason, firstName, liveStatuses, minutesLabel, moodLabel, photoUrl } from "@/lib/app/words";
import { listed, say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Visit"));

export default async function VisitPage({ params, searchParams }: PageProps<"/connect/visits/[id]">) {
  const t = await getAppT();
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
  const [filming, cam, check, notes, heart, thanked] = await Promise.all([cameraSettings(), cameraOf(visit), cameraCheckOf(visit.person_id).then(checkState), notesOn(visit, me), heartFor(visit, me), me.role === "client" || v.status !== "finished" ? [] : thankedBy(visit)]);
  const toCheck = me.role === "office" && filming.on && cam.wanted && (open || live) && check !== "ok";
  // While cameras are switched off, only visits that already have an answer or a recording say anything about them.
  const showCamera = cam.spans.length > 0 || !!cam.said || (filming.on && (open || live) && (cam.wanted || access.canBook));
  const ring = me.role === "staff" ? null : ringOf(v);
  // A visitor keeps the address until the day after the visit. The map goes with it, and only while there is still a way to find.
  const showsWhere = me.role !== "staff" || dayKey(v.starts_at) >= addDays(dayKey(), -1);
  const spot = showsWhere && (open || live) && person.lat !== null && person.lng !== null ? { lat: person.lat, lng: person.lng } : null;
  const doneTasks = v.tasks.filter((x) => x.done_at).length;
  const change = me.role !== "staff" && open && access.canBook ? <ClientVisitButtons id={v.id} date={dayKey(v.starts_at)} time={clock(v.starts_at)} office={me.role === "office"} name={v.person.first} payment={v.payment} /> : null;

  return (
    <main className="cx-page cx-page-wide !px-0 lg:!px-9">
      {me.role !== "staff" ? <Live every={live ? 8 : 30} /> : v.status === "arrived" && showCamera ? <Live every={10} /> : null}
      <div className="cx-duo">
      <div>
      <div data-hero className={`melt order-1 flex min-h-[23rem] flex-col justify-between !rounded-t-none rounded-b-[2.4rem] ${me.role === "office" ? "lg:!rounded-[2.4rem] lg:!px-7" : ""} px-[1.15rem] pb-6`} style={{ "--melt": "36%" } as React.CSSProperties}>
        <Cover src={v.cover} priority sizes={me.role === "office" ? "(min-width: 1024px) 700px, 480px" : undefined} />
        <div className="cx-top flex items-center justify-between">
          <BackToCard id={v.id} href={me.role === "client" ? "/connect" : "/connect/visits"} />
          <Status status={v.status} late={v.late} glass />
        </div>
        <div className="cx-in">
          {v.staff && ring ? <span className="mb-3 block"><LiveRing who={v.staff} {...ring} /></span> : (
            <span className="mb-3 flex -space-x-3">
              <Avatar who={v.person} size={56} className="ring-[3px] ring-white/80" />
              {v.staff ? <Avatar who={v.staff} size={56} className="ring-[3px] ring-white/80" /> : null}
            </span>
          )}
          <h1 className="text-[29px] font-semibold leading-[1.12]">{v.title}</h1>
          <p className="mt-1.5 text-[16.5px] text-white/90">{t("{day}, {time}", { day: longDay(v.starts_at, t), time: clock(v.starts_at) })}</p>
          {v.expected ? <p className="mt-1 text-[16.5px] font-semibold text-lime-400">{t("Expected at about {time}", { time: clock(v.expected) })}</p> : null}
          {me.role === "client" ? <span className="text-white"><YourTime at={v.starts_at} /></span> : null}
          <div data-guide="progress" className="mt-5"><StepBars status={v.status} dark /></div>
        </div>
      </div>

      <div className="cx-in order-3 space-y-4 px-[1.15rem] pt-4 empty:hidden">
        {me.role !== "staff" && v.status !== "cancelled" && v.status !== "no_answer" ? <Card title={t("How it’s going")}><Timeline v={v} /></Card> : null}

        {v.tasks.length && !(me.role === "staff" && v.status === "arrived") ? (
          <Card title={live || v.status === "finished" ? t("{n} of {total} things done", { n: doneTasks, total: v.tasks.length }) : t("The plan")}>
            <ul className="space-y-1">
              {v.tasks.map((x, i) => (
                <li key={i} className="flex min-h-11 items-center gap-3 text-[16px] text-fg">
                  <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${x.done_at ? "bg-lime-500" : "border-2 border-fg/20 dark:border-fg/40"}`}>{x.done_at ? <AppIcon name="tick" size={15} /> : null}</span>
                  <span className="flex-1">{t(x.label)}</span>
                  {x.done_at && live ? <span className="text-[13.5px] tabular-nums text-fg/55">{clock(x.done_at)}</span> : null}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
      </div>

      <div>
      <div className="cx-in order-2 space-y-4 px-[1.15rem] pt-5 empty:hidden">
        {sp.new || sp.paid ? (
          <div className="mist-lime flex items-center gap-3.5 rounded-[1.7rem] p-4 text-fg">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-card/75"><DoneMark id={`${v.id}:${sp.paid ? "paid" : "new"}`} size={42} added /></span>
            <p className="text-[15.5px] leading-snug"><strong className="font-semibold">{sp.paid ? t("Paid, thank you.") : t("Your booking is in.")}</strong> {v.status === "requested" ? t("We’ll tell you as soon as your visitor is confirmed.") : ""}</p>
          </div>
        ) : null}

        {me.role === "staff" && showCamera && (open || live) ? <StaffCamera id={v.id} first={v.person.first} here={v.status === "arrived"} c={{ wanted: cam.wanted && check === "ok" && (filming.on || isOn(cam)), said: cam.said, on: isOn(cam), spans: cam.spans }} cameras={filming.cameras} /> : null}
        {me.role === "staff" ? <StaffVisit v={v} today={dayKey(v.starts_at) === dayKey()} cameraOn={isOn(cam)} office={(await appSettings()).officePhone} /> : null}
        {toCheck ? <Link href={`/connect/cameras/check/${person.id}`} className="tap flex items-center gap-3.5 rounded-[1.6rem] bg-warn p-4 text-warn-fg"><AppIcon name="camera" size={25} className="shrink-0" /><span className="flex-1"><span className="block font-display text-[16.5px] font-semibold">{check === "no" ? "You said no to a camera here" : "Check before a camera is used"}</span><span className="block text-[14.5px]">{check === "no" ? "Tap to read why, or to look at it again." : `Tap to do the risk assessment for ${v.person.first}’s home.`}</span></span><AppIcon name="chevronRight" size={20} /></Link> : null}
        {me.role === "office" ? <OfficePart visit={visit} person={person} me={me} notes={notes} /> : null}

        {v.status === "cancelled" ? <Card><p className="text-[15.5px] text-fg/75">{visit.cancel_reason && me.role !== "staff" ? t("This visit was cancelled: “{reason}”.", { reason: t(visit.cancel_reason) }) : t("This visit was cancelled.")}{v.payment === "paid" ? ` ${t("Our team will be in touch about your payment.")}` : ""}</p></Card> : null}
        {v.status === "no_answer" && me.role === "client" ? <Card><p className="text-[16px] leading-relaxed text-fg">{t("There was no answer at the door. Our team is looking into it and will be in touch with you. If you have news of {name}, please send us a message.", { name: v.person.first })}</p></Card> : null}
        {me.role === "client" && v.payment === "due" && v.status !== "cancelled" ? <PayButton token={v.payToken!} back={`/connect/visits/${v.id}`} /> : null}
        {me.role === "client" ? change : null}
        {me.role === "client" && (sp.new || sp.paid) ? <PushCard publicKey={(await appKeys()).vapidPublic} title={t("Get updates on your phone")} text={t("Know the moment a visit starts and finishes, with fewer emails.")} /> : null}

        {v.update && me.role !== "office" ? (
          <section className="mist-lime rounded-[2rem] p-5 text-fg">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-card/75"><AppIcon name={v.update.mood} size={32} /></span>
              <h2 className="text-[21px] font-semibold leading-tight">{moodLabel(v.update.mood, t)}</h2>
            </div>
            <p dir="auto" className="mt-4 whitespace-pre-line text-[17px] leading-relaxed">{v.update.note}</p>
            <Photos names={v.update.photos} />
            {me.role === "client" ? notes.map((n) => <div key={n.id} className="mt-4 border-t border-fg/15 pt-4"><Later text={n.text} label={t("Added later")} /></div>) : null}
            {v.staff ? <p className="mt-4 text-[14.5px] font-medium text-fg/75">{t("From {name}", { name: v.staff.first })}</p> : null}
            {heart && v.staff ? <ThankYou id={v.id} staff={v.staff.first} said={heart.said} className="mt-4" /> : null}
          </section>
        ) : null}
        {thanked.length ? (
          <p className="glass flex items-center gap-3.5 rounded-[1.7rem] p-4 text-[16px] font-medium leading-snug text-fg">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fde3ea] text-[#d32c52] dark:bg-[#5a1f3c] dark:text-[#ff9db2]"><AppIcon name="heart" size={22} fill /></span>
            {thanked.length === 1 ? t("{name} says thank you", { name: thanked[0] }) : t("{names} say thank you", { names: listOf(thanked, t) })}
          </p>
        ) : null}
        {!v.update && me.role === "client" && notes.length ? <section className="mist-lime space-y-4 rounded-[2rem] p-5 text-fg">{notes.map((n) => <Later key={n.id} text={n.text} label={t("Added later")} />)}</section> : null}
        {me.role === "staff" && notes.length ? (
          <Card title={t("Added after the visit")}>
            <ul className="space-y-4">
              {notes.map((n) => (
                <li key={n.id}>
                  <p dir="auto" className="whitespace-pre-line break-words text-[16px] leading-relaxed text-fg">{n.text}</p>
                  <p className="mt-1 text-[14px] text-fg/65">{friendlyTime(n.created_at, t)} · {n.private ? t("Only the office sees this") : n.ok_at ? t("The family can read this") : t("The office will read it first")}</p>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        {me.role === "staff" && canAddNote(visit) ? <AddNote id={v.id} /> : null}
        {me.role === "client" && v.status === "finished" && v.update && v.staff ? <RateVisit id={v.id} staff={v.staff.first} rating={v.rating} /> : null}
      </div>
      <div className="cx-in order-4 space-y-4 px-[1.15rem] pt-4">
        {me.role !== "staff" && showCamera ? (
          <FamilyCameraCard id={v.id} first={v.person.first} me={v.person.me} repeats={v.repeats} live={v.status === "arrived"} canChange={access.canBook && (open || live) && (filming.on || cam.wanted)} over={!open && !live} office={me.role === "office"} c={familyView(cam, me, check)} />
        ) : null}
        {me.role === "office" && cam.spans.length ? <Recording cam={cam} settings={filming} first={v.person.first} /> : null}

        {v.staff && me.role !== "staff" ? (
          <Link href={`/connect/visitors/${v.staff.id}`} data-guide="visitor" className="glass tap flex items-center gap-4 rounded-[1.9rem] p-4">
            <Avatar who={v.staff} size={62} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] text-fg/65">{me.role === "office" ? t("Visitor") : t("Your visitor")}</span>
              <span className="block break-words font-display text-[19px] leading-tight font-semibold text-fg">{v.staff.name}</span>
            </span>
            <span className="text-[14.5px] font-semibold text-link">{t("See profile")}</span>
          </Link>
        ) : null}

        <Card>
          {spot ? <MapView guide="map" className="-mx-2 -mt-2 mb-2" label={t("Where {name} lives", { name: v.person.first })} pins={[{ id: person.id, at: spot, label: v.person.first }]} /> : null}
          <div className="divide-y divide-fg/[0.07]">
            {showsWhere ? <Fact icon="pin" label={t("Where")}>{[person.address_line, person.town, person.postcode].filter(Boolean).join(", ")}{spot && me.role === "staff" ? <span className="mt-1 block text-[14px] text-fg/65">{t("The pin shows the postcode, so look for the house number.")}</span> : null}</Fact> : null}
            <Fact icon="clock" label={t("How long")}>{listed([minutesLabel(v.minutes, t), v.repeats ? t("part of regular visits") : ""], t)}</Fact>
            {v.ask ? <Fact icon="chat" label={me.role === "client" ? t("Your note") : t("Note from the family")}>{v.ask}</Fact> : null}
            {me.role === "staff" ? <StaffFacts person={person} visit={visit} /> : null}
            {me.role !== "staff" ? <Fact icon="badge" label={t("Booking number")}>{[v.ref, v.payment === "paid" ? t("Paid") : v.payment === "plan" ? t("Part of a plan") : v.payment === "due" ? t("Not paid yet") : ""].filter(Boolean).join(" · ")}</Fact> : null}
            {me.role !== "client" && v.rating ? <Fact icon="star" label={t("Family’s rating")}><Stars value={v.rating} />{visit.rating_note && me.role === "office" ? <p className="mt-1">“{visit.rating_note}”</p> : null}</Fact> : null}
          </div>
        </Card>

        {me.role === "office" ? change : null}
        <Link href={`/connect/messages/${person.id}`} data-guide="message" className="btn btn-white w-full"><AppIcon name="chat" size={20} /> {t("Send a message")}</Link>
        {me.role === "client" ? <p className="px-3 text-center text-[13.5px] leading-snug text-fg/65">{withParts(t("AngelCheck isn’t an emergency service. If someone is in danger, [call 999]."), (words) => <a href="tel:999" className="font-semibold underline">{words}</a>)}</p> : null}
      </div>
      </div>
      </div>
    </main>
  );
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-[1.9rem] p-5">
      {title ? <h2 className="mb-4 text-[18.5px] font-semibold text-fg">{title}</h2> : null}
      {children}
    </section>
  );
}

const Later = ({ text, label }: { text: string; label: string }) => (
  <>
    <p className="text-[14px] font-semibold text-fg/75">{label}</p>
    <p dir="auto" className="mt-1 whitespace-pre-line text-[17px] leading-relaxed">{text}</p>
  </>
);

async function Photos({ names }: { names: string[] }) {
  const t = await getAppT();
  if (!names.length) return null;
  return (
    <div className={`mt-4 grid gap-2 ${names.length > 1 ? "grid-cols-2" : ""}`}>
      {names.map((n) => (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img key={n} src={photoUrl(n)} alt={t("From the visit")} className="aspect-[4/3] w-full rounded-[1.3rem] object-cover" />
      ))}
    </div>
  );
}

/** What a visitor needs at the door. How to get in is shown only on the day itself. */
async function StaffFacts({ person, visit }: { person: Person; visit: Visit }) {
  const t = await getAppT();
  const today = dayKey(visit.starts_at) === dayKey();
  const map = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([person.address_line, person.town, person.postcode].join(", "))}`;
  return (
    <>
      {today ? (
        <div data-guide="route" className="flex flex-wrap gap-2 py-3">
          <Outside href={map} className="btn btn-sm btn-navy"><AppIcon name="pinCheck" size={17} /> {t("Directions")}</Outside>
          {person.phone ? <a href={`tel:${person.phone}`} className="btn btn-sm btn-line"><AppIcon name="phone" size={17} /> {t("Call {name}", { name: firstName(person.name) })}</a> : null}
        </div>
      ) : null}
      {person.entry_notes ? <Fact icon="keyhouse" label={t("Getting in")}>{today ? person.entry_notes : t("You’ll see this on the day of the visit.")}</Fact> : null}
      {person.likes ? <Fact icon="teacup" label={t("What {name} enjoys", { name: firstName(person.name) })}>{person.likes}</Fact> : null}
      {person.good_to_know ? <Fact icon="heartCheck" label={t("Good to know")}>{person.good_to_know}</Fact> : null}
      {today && person.emergency_phone ? <Fact icon="phone" label={person.emergency_name ? t("Emergency contact: {name}", { name: person.emergency_name }) : t("Emergency contact")}><a href={`tel:${person.emergency_phone}`} className="font-semibold underline">{person.emergency_phone}</a></Fact> : null}
    </>
  );
}

async function Recording({ cam, settings, first }: { cam: Camera; settings: CameraSettings; first: string }) {
  const names = await users.list({ in: { id: [...new Set([cam.worn_by, ...cam.asks.map((a) => a.by)].filter((x): x is string => !!x))] } });
  const name = (id: string | null) => names.find((u) => u.id === id)?.name ?? "Someone who has left";
  return <OfficeCameraCard id={cam.id} first={first} on={isOn(cam)} o={{ camera: cam.camera, wornBy: name(cam.worn_by), deleteOn: cam.delete_on!, deletedAt: cam.deleted_at, due: (await cameraJobs([cam])).due.length > 0, asks: cam.asks.map((a) => ({ ...a, who: name(a.by), until: answerBy(a.at) })), log: cam.log, hasLink: !!settings.url }} />;
}

async function OfficePart({ visit, person, me, notes }: { visit: Visit; person: Person; me: AppUser; notes: VisitNote[] }) {
  const open = visit.status === "requested" || visit.status === "confirmed";
  const [all, owner, wanted, follow] = await Promise.all([open ? choicesFor([visit]) : null, users.get(person.owner_id), users.get(visit.want_staff_id), followUpsFor([visit.id]).then((list) => viewFollowUps(list, me))]);
  const choices = all?.get(visit.id) ?? [];
  const u = visit.update;
  const left = ["confirmed", "on_way", "arrived"].includes(visit.status) && nowMs() > dueToEnd(visit);
  return (
    <>
      {left ? <CloseVisit id={visit.id} arrived={visit.status === "arrived"} /> : null}
      {u?.closed ? <section className="glass rounded-[1.9rem] p-5"><h2 className="text-[18.5px] font-semibold text-fg">{visit.status === "finished" ? "Closed by the office: it went ahead" : visit.status === "no_answer" ? "Closed by the office: nobody answered" : "Closed by the office: nobody went"}</h2><p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-fg">{u.private_note}</p><p className="mt-2 text-[14px] text-fg/65">{u.closed.by}, {friendlyTime(u.closed.at)}. Only the office sees this.</p></section> : null}
      {follow.map((f) => <FollowUpCard key={f.id} f={f} />)}
      {(visit.status === "no_answer" || u?.concern) && !follow.some((f) => f.kind === "no_answer" || f.kind === "concern") ? (
        <section className="rounded-[1.9rem] bg-alarm p-5 text-white">
          <h2 className="flex items-center gap-2 text-[18.5px] font-semibold"><AppIcon name="alert" size={22} /> {visit.status === "no_answer" ? "No answer at the door" : "Concern raised"}</h2>
          <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed">{u?.private_note || "No note was left."}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {owner?.phone ? <a href={`tel:${owner.phone}`} className="btn btn-sm btn-white">Call {firstName(owner.name)}</a> : null}
            {person.phone ? <a href={`tel:${person.phone}`} className="btn btn-sm btn-line-light">Call {firstName(person.name)}</a> : null}
            {person.emergency_phone ? <a href={`tel:${person.emergency_phone}`} className="btn btn-sm btn-line-light">Call emergency contact</a> : null}
          </div>
        </section>
      ) : null}
      {visit.status === "requested" && choices.some((c) => c.offered) ? <Offers id={visit.id} choices={choices.filter((c) => c.offered)} /> : null}
      {open ? <AssignVisitor id={visit.id} choices={choices} current={visit.staff_id} asked={wanted ? firstName(wanted.name) : null} /> : null}
      {visit.status === "finished" && u && !u.closed ? (
        <CheckUpdate id={visit.id} mood={u.mood} note={u.note} shared={!!visit.update_ok_at} family={owner ? firstName(owner.name) : "the family"} original={u.original} edited={u.edited ? `Changed by ${u.edited.by}, ${friendlyTime(u.edited.at)}.` : undefined}>
          <Photos names={u.photos} />
          {u.private_note && !u.concern ? <p className="mt-4 rounded-2xl bg-warn p-3.5 text-[15px] text-warn-fg"><strong className="font-semibold">For the office only:</strong> {u.private_note}</p> : null}
        </CheckUpdate>
      ) : null}
      {/* A worry added later is already in its follow-up above. */}
      {notes.filter((n) => !(n.concern && follow.some((f) => f.kind === "concern" && f.note === n.text))).map((n) => <NoteToCheck key={n.id} id={n.id} text={n.text} when={friendlyTime(n.created_at)} state={n.private ? "office" : n.ok_at ? "shared" : "waiting"} original={n.original} by={n.ok_by} family={owner ? firstName(owner.name) : "The family"} ready={!!visit.update_ok_at} />)}
      {visit.delay && visit.status !== "requested" && visit.status !== "cancelled" ? <p className="rounded-2xl bg-warn px-4 py-3 text-[14.5px] leading-snug text-warn-fg"><strong className="font-semibold">Said they were running late:</strong> {delayReason(visit.delay.reason)}. Told us at {clock(visit.delay.at)}, expecting to arrive at about {clock(visit.delay.due)}.{visit.delay.note ? ` “${visit.delay.note}”` : ""}</p> : null}
      {visit.place ? <p className={`rounded-2xl px-4 py-3 text-[14.5px] font-medium ${visit.place.near ? "bg-ok/70 text-ok-fg" : "bg-bad-soft text-bad"}`}>{visit.place.near ? "Checked in at the right place." : `Checked in ${(visit.place.metres / 1000).toFixed(1)} km from the postcode.`}</p> : null}
    </>
  );
}
