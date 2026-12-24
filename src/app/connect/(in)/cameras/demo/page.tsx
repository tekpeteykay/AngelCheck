import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CameraDemo } from "@/components/app/CameraDemo";
import { Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { cameraSettings } from "@/lib/app/store";
import { dayKey, ukTime } from "@/lib/app/time";

export const metadata: Metadata = { title: "Body camera demo" };

/** Office: how cameras will work, for showing to someone. Everything in it is made up and stays on this screen. */
export default async function Demo() {
  await requireUser("office");
  if (!(await cameraSettings()).demo) redirect("/connect/cameras");
  return (
    <main className="cx-page">
      <Top title="Body camera demo" back="/connect/cameras" />
      <CameraDemo start={ukTime(dayKey(), "10:02").toISOString()} />
    </main>
  );
}
