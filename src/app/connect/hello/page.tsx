import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActForm, Field } from "@/components/app/client";
import { PhoneBox } from "@/components/app/PhoneBox";
import { AppIcon } from "@/components/app/AppIcon";
import { getUser } from "@/lib/app/auth";
import { saveMe } from "../actions";

export const metadata: Metadata = { title: "Welcome" };

export default async function Hello() {
  const me = await getUser();
  if (!me) redirect("/connect/sign-in");
  return (
    <main className="cx-col cx-page-bare cx-top cx-in">
      <span className="mist-lime mt-8 inline-flex h-16 w-16 items-center justify-center rounded-full text-fg"><AppIcon name="halo" size={30} /></span>
      <h1 className="mt-6 text-[32px] font-semibold leading-tight text-fg">Welcome. What should we call you?</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-fg/70">Your visitor and our team will see your name.</p>
      <ActForm action={saveMe} submit="Let’s go" liquid className="mt-7">
        <input type="hidden" name="first" value="1" />
        <div className="space-y-5">
          <Field name="name" label="Your name" autoComplete="name" defaultValue={me.name} />
          <PhoneBox label="Phone number (optional)" value={me.phone ?? ""} hint="So we can reach you quickly about a visit." />
        </div>
      </ActForm>
    </main>
  );
}
