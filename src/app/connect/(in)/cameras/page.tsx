import type { Metadata } from "next";
import { CameraSetup, CameraSwitch, DemoCard } from "@/components/app/Camera";
import { Heading, LinkRow, Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { answerBy, cameraJobs, openAsks, peopleToAssess, recordings } from "@/lib/app/camera";
import { cameraSettings, people, visits, type Camera } from "@/lib/app/store";
import { friendlyTime, longDay } from "@/lib/app/time";

export const metadata: Metadata = { title: "Body cameras" };

/** Office: switching cameras on, the list of cameras, and every recording that still exists. */
export default async function Cameras() {
  await requireUser("office");
  const [s, all, toAssess] = await Promise.all([cameraSettings(), recordings(), peopleToAssess()]);
  const { asked, due } = await cameraJobs(all);
  const rest = all.filter((c) => !asked.includes(c) && !due.includes(c));
  const [folk, seen] = await Promise.all([people.list({ in: { id: [...new Set(all.map((c) => c.person_id))] } }), visits.list({ in: { id: all.map((c) => c.id) } })]);
  const row = (c: Camera, sub: string) => <LinkRow key={c.id} href={`/connect/visits/${c.id}`} icon="camera" title={folk.find((p) => p.id === c.person_id)?.name ?? "Someone"} sub={`${friendlyTime(seen.find((v) => v.id === c.id)?.starts_at ?? c.spans[0].on)}, ${c.camera}. ${sub}`} />;
  const list = (title: string, rows: React.ReactNode[]) => (rows.length ? <section><Heading>{title}</Heading><div className="tray space-y-2">{rows}</div></section> : null);
  return (
    <main className="cx-page">
      <Top title="Body cameras" back="/connect/you" />
      <div className="cx-in space-y-6">
        <CameraSwitch on={s.on} cameras={s.cameras.length} ready={s.ready} />
        <DemoCard on={s.demo} />
        {list("Check before a camera is used", toAssess.map((p) => <LinkRow key={p.id} href={`/connect/cameras/check/${p.id}`} icon="camera" title={p.name} sub="A camera was asked for. Do the risk assessment." />))}
        {list("Questions to answer", asked.map((c) => row(c, `Answer by ${longDay(answerBy(openAsks(c)[0].at))}.`)))}
        {list("Time to delete", due.map((c) => row(c, "Delete it in your camera system.")))}
        {list("Recordings", rest.slice(0, 50).map((c) => row(c, `Delete on ${longDay(c.delete_on!)}.`)))}
        <CameraSetup s={{ cameras: s.cameras, url: s.url, keepDays: s.keepDays }} />
      </div>
    </main>
  );
}
