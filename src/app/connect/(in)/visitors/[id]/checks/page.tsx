import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/AppIcon";
import { Fact, Heading, Top } from "@/components/app/kit";
import { CheckCard, Decide } from "@/components/app/Vetting";
import { requireUser } from "@/lib/app/auth";
import { renewOn } from "@/lib/app/jobs";
import { automationSettings, users } from "@/lib/app/store";
import { dayKey, friendlyTime, longDay } from "@/lib/app/time";
import { missingChecks, vetLabel, vetState, vettingOf } from "@/lib/app/vetting";
import { dbsAnswers, firstName, labelOf, photoUrl, vetChecks, workRoutes } from "@/lib/app/words";

export const metadata: Metadata = { title: "Checks" };

/** For the office only: what a visitor sent, what has been checked and by whom, and the decision. */
export default async function VisitorChecks({ params }: PageProps<"/connect/visitors/[id]/checks">) {
  await requireUser("office");
  const { id } = await params;
  const u = await users.get(id);
  if (u?.role !== "staff") notFound();
  const [v, timing] = await Promise.all([vettingOf(id), automationSettings()]);
  const state = vetState(v);
  const d = v.details;
  const first = firstName(u.name);
  const left = missingChecks(v);
  const line = { collecting: `${first} hasn’t sent their details yet. You can still record checks you’ve done.`, sent: left.length ? "Do each check, then approve them." : "Every check is done. They’re ready for you to approve.", approved: v.work_until ? `They can take visits until ${longDay(v.work_until)} ${v.work_until.slice(0, 4)}.` : "They can see and take visits.", lapsed: "They can’t take visits until you’ve checked their right to work again.", declined: "Their details have been deleted." }[state];
  return (
    <main className="cx-page cx-page-wide">
      <Top title={`${first}’s checks`} back={`/connect/visitors/${id}`} />
      <div className="cx-split space-y-7">
        <div className="cx-in space-y-7">
        <section className={`${state === "approved" ? "mist-lime text-fg" : state === "lapsed" ? "bg-alarm text-white" : "mist-navy"} rounded-[2rem] p-5`}>
          <p className="font-display text-[23px] font-semibold leading-tight">{vetLabel[state]}</p>
          <p className="mt-1 text-[15.5px] leading-snug opacity-85">{line}</p>
          <p className="mt-3 text-[14.5px] font-medium">{vetChecks.length - left.length} of {vetChecks.length} checks done</p>
        </section>
        {d.legal_name ? (
          <section>
            <Heading>What {first} sent</Heading>
            <div className="glass divide-y divide-fg/8 rounded-[1.9rem] px-5 py-2">
              <Fact icon="person" label="Name on their ID">{d.legal_name}</Fact>
              {d.birth ? <Fact icon="diary" label="Date of birth">{longDay(d.birth)} {d.birth.slice(0, 4)}</Fact> : null}
              <Fact icon="home" label="Home address">{[d.address, d.postcode].filter(Boolean).join(", ")}</Fact>
              <Fact icon="badge" label="Right to work">{labelOf(workRoutes, d.work_route)}{d.share_code ? <span className="mt-1 block select-all font-semibold tracking-wide">{d.share_code.match(/.{3}/g)!.join(" ")}</span> : null}</Fact>
              <Fact icon="shieldLeaf" label="DBS certificate">{labelOf(dbsAnswers, d.dbs)}</Fact>
              {d.referees?.map((r, i) => <Fact key={i} icon="people" label={`Referee ${i + 1}`}>{r.name}, {r.how}{r.contact ? <a className="block break-all font-semibold underline" href={r.contact.includes("@") ? `mailto:${r.contact}` : `tel:${r.contact.replace(/\s/g, "")}`}>{r.contact}</a> : null}</Fact>)}
            </div>
            {d.id_photo ? (
              <a href={photoUrl(d.id_photo)} target="_blank" rel="noreferrer" className="leaf tap mt-2.5 block overflow-hidden p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(d.id_photo)} alt={`The ID ${first} sent`} className="max-h-64 w-full rounded-[1.2rem] object-contain" />
                <span className="flex items-center justify-center gap-1.5 py-2 text-[14px] font-semibold text-fg"><AppIcon name="lockHeart" size={16} /> Only the office can see this</span>
              </a>
            ) : null}
          </section>
        ) : null}
        </div>
        <div className="cx-in space-y-7 empty:hidden">
        <section>
          <Heading>Checks</Heading>
          <div className="tray space-y-2">{vetChecks.map((c) => <CheckCard key={`${c.key}${v.checks[c.key]?.at ?? ""}`} id={id} check={c.key} record={v.checks[c.key]} due={renewOn(c.key, v.checks[c.key]?.on, timing) ?? undefined} locked={v.status === "declined"} today={dayKey()} />)}</div>
        </section>
        <Decide id={id} first={first} status={v.status} left={left.map((c) => c.title)} />
        {v.log.length ? (
          <section>
            <Heading>History</Heading>
            <ul className="glass space-y-3 rounded-[1.9rem] p-5">{[...v.log].reverse().map((l) => <li key={l.at} className="text-[15px] leading-snug text-fg">{l.what}<span className="block text-[13.5px] text-fg/60">{l.by}, {friendlyTime(l.at)}</span></li>)}</ul>
          </section>
        ) : null}
        </div>
      </div>
    </main>
  );
}
