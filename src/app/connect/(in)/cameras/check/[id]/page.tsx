import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CameraAssess } from "@/components/app/Camera";
import { Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { askedFor, cameraCheckOf, checkHistory, checkState } from "@/lib/app/camera";
import { people, visits } from "@/lib/app/store";
import { friendlyTime, longDay } from "@/lib/app/time";
import { firstName, openStatuses } from "@/lib/app/words";

export const metadata: Metadata = { title: "Body camera risk assessment" };

export default async function CheckHome({ params }: PageProps<"/connect/cameras/check/[id]">) {
  await requireUser("office");
  const person = await people.get((await params).id);
  if (!person) notFound();
  const [check, log, ahead] = await Promise.all([cameraCheckOf(person.id), checkHistory(person.id), visits.list({ eq: { person_id: person.id }, in: { status: openStatuses } })]);
  const state = checkState(check);
  return (
    <main className="cx-page">
      <Top title="Risk assessment" sub={person.name} back="/connect/cameras" />
      <div className="cx-in space-y-5">
        {check ? (
          <section className={`rounded-[1.9rem] p-5 ${state === "ok" ? "bg-ok text-ok-fg" : state === "no" ? "bg-bad-soft text-bad" : "bg-warn text-warn-fg"}`}>
            <h2 className="text-[18.5px] font-semibold">{state === "ok" ? "A camera can be used" : state === "no" ? "No camera at this home" : "This assessment has run out"}</h2>
            <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed">{check.note}</p>
            <p className="mt-2 text-[14.5px]">{check.why.join(", ")}. {check.by}, {friendlyTime(check.at)}. {state === "waiting" ? "Ran out on" : "Look again by"} {longDay(`${check.until}T12:00:00Z`)}.</p>
          </section>
        ) : null}
        <CameraAssess key={check?.at} id={person.id} first={firstName(person.name)} asked={(await askedFor(ahead)).size > 0} />
        {log.length ? <details className="glass rounded-[1.9rem] px-5 py-2 text-[14.5px] text-fg/75"><summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-fg">History</summary><ul className="space-y-2 pb-3">{[...log].reverse().map((l, i) => <li key={i}><span className="block text-fg">{l.what}</span>{l.by}, {friendlyTime(l.at)}</li>)}</ul></details> : null}
      </div>
    </main>
  );
}
