import type { Metadata } from "next";
import { signOutEverywhere } from "@/app/connect/actions";
import { ActionButton, Outside } from "@/components/app/client";
import { GuideRow } from "@/components/app/Guide";
import { Avatar } from "@/components/app/kit";
import { PushSwitch, SignOutButton } from "@/components/app/PushToggle";
import { EffectsRow } from "@/components/app/Effects";
import { ThemeRow } from "@/components/app/Theme";
import { EditMe } from "@/components/app/YouParts";
import { orgPeople, orgView } from "@/lib/app/orgs";
import { appKeys } from "@/lib/app/store";

export const metadata: Metadata = { title: "You" };

export default async function OrgYou() {
  const { me, org, mode } = await orgView();
  if (mode !== "org") return <main className="cx-page cx-top"><h1 className="text-[30px] font-semibold text-fg">You</h1><p className="glass mt-5 rounded-[1.9rem] p-5 text-[16px] text-fg">Here they change their name, phone notifications and dark mode, and sign out.</p></main>;
  const [keys, team] = await Promise.all([appKeys(), orgPeople(org.id)]);
  return (
    <main className="cx-page cx-top cx-in mx-auto max-w-[560px] space-y-6">
      <h1 className="text-[30px] font-semibold text-fg">You</h1>
      <section className="mist-navy flex items-center gap-4 rounded-[2rem] p-5"><Avatar who={me} size={72} className="ring-[3px] ring-white/40" /><div className="min-w-0 flex-1"><h2 className="truncate text-[21px] font-semibold">{me.name}</h2><p className="truncate text-[14.5px] text-white/80">{org.name}</p><EditMe name={me.name} phone={me.phone ?? ""} /></div></section>
      <div className="tray space-y-2"><PushSwitch publicKey={keys.vapidPublic} /><ThemeRow /><EffectsRow /><GuideRow who={me.id} /></div>
      <section className="glass rounded-[1.9rem] p-5"><h2 className="text-[18.5px] font-semibold text-fg">Who can see this</h2><ul className="mt-2 space-y-1 text-[16px] text-fg">{team.map((u) => <li key={u.id}>{u.name}{u.id === me.id ? " (you)" : ""}</li>)}</ul><p className="mt-3 text-[14.5px] leading-relaxed text-fg/70">To add or remove someone, please <Outside href="mailto:hello@angelcheck.org" className="font-semibold underline">email our team</Outside>.</p></section>
      <div className="space-y-2.5"><SignOutButton /><div className="flex justify-center"><ActionButton sm tone="line" className="!border-0" run={signOutEverywhere as never} sure={{ title: "Sign out everywhere?", text: "Use this if you’ve lost a phone. Every phone and computer will need a new code to get back in.", yes: "Sign out everywhere" }}>Sign out everywhere</ActionButton></div></div>
    </main>
  );
}
