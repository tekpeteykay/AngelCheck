import type { Metadata } from "next";
import { addClient } from "../../../actions";
import { ActForm, Field } from "@/components/app/client";
import { Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";

export const metadata: Metadata = { title: "Add a client" };

export default async function NewClient() {
  await requireUser("office");
  return (
    <main className="cx-page">
      <Top title="Add a client" back="/connect/team?show=clients" />
      <p className="mb-6 text-[16px] leading-relaxed text-navy-900/75">This is the person who books, for example a daughter or son. Next you’ll add who we’re visiting.</p>
      <ActForm action={addClient} submit="Next" liquid>
        <div className="space-y-5"><Field name="name" label="Full name" autoComplete="off" /><Field name="email" label="Email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" hint="We’ll email them how to sign in." /><Field name="phone" label="Phone (optional)" type="tel" autoComplete="off" /></div>
      </ActForm>
    </main>
  );
}
