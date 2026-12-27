import Link from "next/link";
import { notFound } from "next/navigation";
import { pauseSeries, setPhoto, startSeries } from "../../../actions";
import { DoneMark } from "@/components/app/DoneMark";
import { AppIcon } from "@/components/app/AppIcon";
import { CancelBooking, PayButton } from "@/components/app/ClientVisit";
import { ActionButton, PhotoButton } from "@/components/app/client";
import { EditPerson, Sharing } from "@/components/app/FamilyParts";
import { Avatar, Fact, Heading, LinkRow, Top } from "@/components/app/kit";
import { VisitRow } from "@/components/app/VisitCard";
import { RemoveButton } from "@/components/app/RemovePerson";
import { LiquidButton } from "@/components/LiquidButton";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { cameraSettings, family, series, users } from "@/lib/app/store";
import { dayMonth, dayName, listOf, longDay, nowMs } from "@/lib/app/time";
import { referralOf } from "@/lib/app/orgs";
import { personFor, viewVisits, visitsFor } from "@/lib/app/visits";
import { firstName, minutesLabel, moodLabel } from "@/lib/app/words";
import { getPaymentLink } from "@/lib/db";
import { listed, say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Profile"));

export default async function PersonPage({ params, searchParams }: PageProps<"/connect/family/[id]">) {
  const t = await getAppT();
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const found = await personFor(me, id);
  if (!found || me.role === "staff") notFound();
  const { person, mine, canBook } = found;
  const edit = mine || me.role === "office";
  const day = 86400_000;
  const [rows, shared, regular, owner, referral, filming] = await Promise.all([
    visitsFor(me, { personId: id, from: nowMs() - 120 * day, to: nowMs() + 60 * day }),
    family.list({ eq: { person_id: id }, order: ["created_at", "asc"] }),
    series.list({ eq: { person_id: id } }),
    users.get(person.owner_id),
    me.role === "office" ? referralOf(person) : null,
    me.role === "office" ? cameraSettings() : null,
  ]);
  const all = await viewVisits(rows, me);
  const ahead = all.filter((v) => ["requested", "confirmed", "on_way", "arrived"].includes(v.status) && Date.parse(v.starts_at) > nowMs() - 6 * 3600_000);
  const past = all.filter((v) => v.status === "finished").reverse();
  const moods = past.filter((v) => v.update).slice(0, 5).reverse();
  const links = await Promise.all(regular.map((s) => getPaymentLink(s.pay_token)));
  const first = firstName(person.name);
  const face = <Avatar who={person} size={116} className="ring-4 ring-white dark:ring-rim" />;
  return (
    <main className="cx-page cx-page-wide">
      <Top title="" back={me.role === "office" ? "/connect/team" : "/connect"} right={edit ? <EditPerson person={person} start={sp.edit === "1"} next={sp.next === "book" ? "book" : ""} /> : null} />
      <div className="cx-duo">
        <div>
        <div className="cx-in order-1 space-y-6">
        <div className="flex flex-col items-center text-center">
          {edit ? <PhotoButton save={setPhoto.bind(null, "p", id)}>{face}</PhotoButton> : face}
          <h1 className="mt-4 text-[29px] font-semibold leading-tight text-fg">{person.name}</h1>
          <p className="mt-1 text-[15.5px] text-fg/65">{[person.relationship && (mine || me.role === "office") ? t(person.relationship) : "", person.town].filter(Boolean).join(" · ")}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {canBook ? <LiquidButton href={`/connect/book?who=${id}`} data-guide="book">{t("Book a visit")}</LiquidButton> : null}
            <Link href={`/connect/messages/${id}`} className="btn btn-white !min-h-12"><AppIcon name="chat" size={19} /> {t("Message")}</Link>
          </div>
        </div>

        {sp.new || sp.paid ? <div className="mist-lime flex items-center gap-3.5 rounded-[1.7rem] p-4 text-fg"><span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-card/75"><DoneMark id={`${id}:${sp.paid ? "paid" : "new"}`} size={42} added /></span><p className="text-[15.5px] font-medium leading-snug">{sp.paid ? t("Paid, thank you. The visits are in your diary.") : t("Your booking is in. One step left before the visits start.")}</p></div> : null}

        {moods.length > 1 ? (
          <section className="mist-lime rounded-[2rem] p-5 text-fg">
            <h2 className="text-[18.5px] font-semibold">{t("How {name} has been", { name: first })}</h2>
            <ol className="mt-4 flex justify-between gap-1">
              {moods.map((v) => (
                <li key={v.id} className="flex flex-1 flex-col items-center gap-1.5">
                  <Link href={`/connect/visits/${v.id}`} aria-label={listed([moodLabel(v.update!.mood, t), longDay(v.starts_at, t)], t)} className="tap inline-flex h-12 w-12 items-center justify-center rounded-full bg-card/75"><AppIcon name={v.update!.mood} size={27} /></Link>
                  <span className="text-[12.5px] text-fg/70">{dayMonth(v.starts_at, t)}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {regular.map((s, i) => {
          const link = links[i];
          if (!link || link.status === "cancelled" || link.status === "refunded") return null;
          const due = link.status === "pending";
          return (
            <section key={s.id} className="space-y-3">
              <div className="glass rounded-[2rem] p-5">
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pick text-lime-400"><AppIcon name="repeat" size={23} /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[18.5px] font-semibold text-fg">{t("Regular visits")}</h2>
                    <p className="text-[14.5px] leading-snug text-fg/70">{t("{days} at {time}", { days: s.days.length === 5 ? t("Every weekday") : listOf(s.days.map((d) => dayName(d, t)), t), time: s.time })}<br />{listed([s.every_weeks > 1 ? t("Every {n} weeks", { n: s.every_weeks }) : "", t("{time} each", { time: minutesLabel(s.minutes, t) })], t)}</p>
                  </div>
                </div>
                {!due && canBook ? (
                  <div className="mt-4">
                    {s.paused ? <ActionButton tone="navy" sm run={pauseSeries.bind(null, s.id, false)}>{t("Start visits again")}</ActionButton> : <ActionButton tone="line" sm run={pauseSeries.bind(null, s.id, true)} sure={{ title: t("Pause regular visits?"), text: t("We’ll cancel {name}’s upcoming regular visits until you start them again. This doesn’t stop your plan payments. You can change those under You.", { name: first }), yes: t("Pause visits") }}>{t("Pause visits")}</ActionButton>}
                  </div>
                ) : null}
                {due && me.role === "office" ? (
                  <div className="mt-4"><p className="mb-3 text-[14.5px] text-fg/70">Not paid online yet. If payment has been arranged another way, you can add the next 4 weeks of visits.</p><ActionButton sm run={startSeries.bind(null, s.id)}>Add the visits</ActionButton></div>
                ) : null}
              </div>
              {due && link.customer_email === me.email ? <PayButton token={link.token} back={`/connect/family/${id}`} /> : null}
              {due && !s.filled_to && link.customer_email === me.email ? <CancelBooking token={link.token} /> : null}
            </section>
          );
        })}

        </div>
        <div className="cx-in order-3 space-y-6 pt-6 empty:hidden">
        {edit ? (
          <section className="glass divide-y divide-fg/[0.07] rounded-[1.9rem] px-5 py-2">
            <Fact icon="pin" label={t("Address")}>{[person.address_line, person.town, person.postcode].filter(Boolean).join(", ")}</Fact>
            {person.phone ? <Fact icon="phone" label={t("Phone")}><a href={`tel:${person.phone}`} className="underline">{person.phone}</a></Fact> : null}
            {person.likes ? <Fact icon="teacup" label={t("Enjoys")}>{person.likes}</Fact> : null}
            {person.good_to_know ? <Fact icon="heartCheck" label={t("Good to know")}>{person.good_to_know}</Fact> : null}
            {person.entry_notes ? <Fact icon="keyhouse" label={t("Getting in")}>{person.entry_notes}</Fact> : null}
            {person.emergency_phone ? <Fact icon="alert" label={t("Emergency contact")}>{person.emergency_name} <a href={`tel:${person.emergency_phone}`} className="underline">{person.emergency_phone}</a></Fact> : null}
            {me.role === "office" && owner ? <Fact icon="person" label="Booked by"><Link href={`/connect/clients/${owner.id}`} className="font-semibold underline">{owner.name}</Link></Fact> : null}
            {referral ? <Fact icon="people" label="Referred by an organisation"><Link href={`/connect/referrals/${referral.id}`} className="font-semibold underline">Open referral {referral.ref}</Link></Fact> : null}
          </section>
        ) : null}
        </div>
        </div>
        <div>
        <div className="cx-in order-2 space-y-6 pt-6 empty:hidden">
        {ahead.length ? <section><Heading>{t("Coming up")}</Heading><div className="tray space-y-2">{ahead.slice(0, 6).map((v) => <VisitRow key={v.id} v={v} />)}</div></section> : null}
        {past.length ? <section><Heading>{t("Past visits")}</Heading><div className="tray space-y-2">{past.slice(0, 8).map((v) => <VisitRow key={v.id} v={v} />)}</div></section> : null}
        </div>
        <div className="cx-in order-4 space-y-6 pt-6 empty:hidden">
        {filming?.on ? <div className="tray"><LinkRow href={`/connect/cameras/check/${id}`} icon="camera" title="Body camera risk assessment" sub="Needed before a camera is used here" /></div> : null}
        {mine ? <Sharing personId={id} first={first} list={shared} /> : null}
        {edit && !referral ? <RemoveButton person={{ id, first }} /> : null}
        </div>
        </div>
      </div>
    </main>
  );
}
