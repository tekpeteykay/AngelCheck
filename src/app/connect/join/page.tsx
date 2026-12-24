import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AnimatedLogo } from "@/components/AnimatedLogo";
import { JoinSteps } from "@/components/app/JoinSteps";
import { LiquidButton } from "@/components/LiquidButton";
import { getUser, readJoinToken } from "@/lib/app/auth";
import { appReady } from "@/lib/app/store";

export const metadata: Metadata = { title: "Join the team", referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/** Where the link in a team invite lands. Opening it changes nothing: email scanners open links too. */
export default async function Join({ searchParams }: PageProps<"/connect/join">) {
  const { t } = await searchParams;
  const token = typeof t === "string" ? t : "";
  const user = (await appReady()) ? await readJoinToken(token) : null;
  // Used by the person holding this phone: either just now, as joining refreshes this page, or on an earlier day.
  if (!user && token && (await getUser())?.id === token.split(".")[0]) redirect("/connect?install=1");
  return (
    <main className="cx-col cx-page-bare cx-top">
      <div className="mt-6 inline-flex rounded-[1.4rem] bg-navy-900 px-4 py-2.5"><AnimatedLogo className="h-10 w-auto" /></div>
      {user ? (
        <JoinSteps token={token} id={user.id} name={user.name} phone={user.phone ?? ""} days={user.profile.days ?? []} about={user.profile.about ?? ""} by={user.prefs.invite!.by} visitor={user.role === "staff"} />
      ) : (
        <div className="cx-in mt-10">
          <h1 className="text-[31px] font-semibold leading-tight text-navy-900">This invite isn’t working any more</h1>
          <p className="mt-3 text-[16.5px] leading-relaxed text-navy-900/75">It may have run out or been used already. If you’ve joined before, just sign in with your email. If not, ask the office to send you a new one.</p>
          <div className="mt-7"><LiquidButton size="lg" className="liquid-wide" href="/connect/sign-in">Sign in</LiquidButton></div>
        </div>
      )}
    </main>
  );
}
