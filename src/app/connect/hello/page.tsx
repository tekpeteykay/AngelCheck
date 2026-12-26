import { redirect } from "next/navigation";
import { ActForm, Field } from "@/components/app/client";
import { PhoneBox } from "@/components/app/PhoneBox";
import { AppIcon } from "@/components/app/AppIcon";
import { getAppT, getUser, titled } from "@/lib/app/auth";
import { PhonesOnly } from "@/components/app/PhonesOnly";
import { needsPhone } from "@/lib/app/device";
import { saveMe } from "../actions";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Welcome"));

export default async function Hello() {
  const t = await getAppT();
  const me = await getUser();
  if (!me) redirect("/connect/sign-in");
  if (await needsPhone(me.role)) return <PhonesOnly email={me.email} />;
  return (
    <main className="cx-col cx-page-bare cx-top cx-in">
      <span className="mist-lime mt-8 inline-flex h-16 w-16 items-center justify-center rounded-full text-fg"><AppIcon name="halo" size={30} /></span>
      <h1 className="mt-6 text-[32px] font-semibold leading-tight text-fg">{t("Welcome. What should we call you?")}</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-fg/70">{t("Your visitor and our team will see your name.")}</p>
      <ActForm action={saveMe} submit={t("Let’s go")} liquid className="mt-7">
        <input type="hidden" name="first" value="1" />
        <div className="space-y-5">
          <Field name="name" label={t("Your name")} autoComplete="name" defaultValue={me.name} />
          <PhoneBox label={t("Phone number (optional)")} value={me.phone ?? ""} hint={t("So we can reach you quickly about a visit.")} />
        </div>
      </ActForm>
    </main>
  );
}
