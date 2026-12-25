import { redirect } from "next/navigation";
import { ChecksForm } from "@/components/app/ChecksForm";
import { Top } from "@/components/app/kit";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { vettingOf } from "@/lib/app/vetting";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Your checks"));

export default async function Checks() {
  const t = await getAppT();
  const me = await requireUser("staff");
  const v = await vettingOf(me.id);
  if (v.status !== "collecting") redirect("/connect");
  const d = v.details;
  const known: Record<string, string> = { legal_name: d.legal_name ?? me.name, birth: d.birth ?? "", address: d.address ?? "", postcode: d.postcode ?? "", work_route: d.work_route ?? "", share_code: d.share_code ?? "", dbs: d.dbs ?? "" };
  d.referees?.forEach((r, i) => Object.assign(known, { [`ref_name_${i + 1}`]: r.name, [`ref_how_${i + 1}`]: r.how, [`ref_contact_${i + 1}`]: r.contact }));
  return (
    <main className="cx-page">
      <Top title={t("Your checks")} back="/connect" />
      {v.ask ? <div role="status" className="mb-5 rounded-[1.6rem] bg-warn p-4 text-[15.5px] leading-snug text-warn-fg"><p className="font-semibold">{t("The office asked")}</p><p className="mt-1 whitespace-pre-line">{v.ask}</p></div> : null}
      <ChecksForm id={me.id} known={known} photo={!!d.id_photo} />
    </main>
  );
}
