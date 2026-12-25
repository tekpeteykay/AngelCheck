import Image from "next/image";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AnimatedLogo } from "@/components/AnimatedLogo";
import { InstallPopup } from "@/components/app/Install";
import { SignIn } from "@/components/app/SignIn";
import { demoMode, getUser } from "@/lib/app/auth";
import { appReady } from "@/lib/app/store";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: PageProps<"/connect/sign-in">) {
  const [ready, { install, invited }] = [await appReady(), await searchParams];
  if (ready && (await getUser())) redirect(install ? "/connect?install=1" : "/connect");
  return (
    <main className="relative isolate flex min-h-svh flex-col justify-between overflow-hidden bg-navy-900">
      <div className="absolute inset-0 -z-10">
        <Image src="/images/regular-wellbeing-check.jpg" alt="" fill priority sizes="100vw" className="object-cover" style={{ objectPosition: "58% 30%" }} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,21,64,0.55)_0%,rgba(8,21,64,0)_26%,rgba(8,21,64,0.1)_45%,rgba(8,21,64,0.85)_100%)]" />
      </div>
      <div className="cx-col cx-top px-6 pt-8">
        <AnimatedLogo className="h-12 w-auto" />
        <span className="sr-only">AngelCheck Connect</span>
      </div>
      <div className="cx-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {invited ? <p className="mb-3 rounded-[1.6rem] bg-navy-900/80 px-5 py-4 text-[15.5px] leading-snug text-white">You’ve been invited to follow someone’s visits. Sign in with the email address your invite came to. There’s nothing to install.</p> : null}
        <SignIn ready={ready} demo={demoMode()} />
      </div>
      {ready && !invited ? <InstallPopup wait={5500} /> : null}
    </main>
  );
}
