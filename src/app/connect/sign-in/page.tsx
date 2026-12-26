import { redirect } from "next/navigation";
import { AnimatedLogo } from "@/components/AnimatedLogo";
import { Guide } from "@/components/app/Guide";
import { InstallPopup } from "@/components/app/Install";
import { SignIn } from "@/components/app/SignIn";
import { WelcomeSlides } from "@/components/app/Slides";
import { WelcomeBar } from "@/components/app/Theme";
import { demoMode, getAppT, getUser, titled } from "@/lib/app/auth";
import { appReady } from "@/lib/app/store";
import { welcomePhotos } from "@/lib/app/words";
import { say } from "@/lib/i18n/translate";
import { LanguagePill } from "@/components/app/Language";

export const generateMetadata = () => titled(say("Sign in"));
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: PageProps<"/connect/sign-in">) {
  const t = await getAppT();
  const [ready, { install, invited }] = [await appReady(), await searchParams];
  if (ready && (await getUser())) redirect(install ? "/connect?install=1" : "/connect");
  return (
    <main className="cx-welcome fixed inset-0 isolate bg-navy-900">
      <WelcomeBar />
      <WelcomeSlides photos={welcomePhotos} />
      <div className="no-scrollbar h-full overflow-y-auto overscroll-contain">
        <div className="flex min-h-full flex-col justify-between">
          <div className="cx-col cx-top px-6 pb-6">
            <div className="flex items-center justify-between gap-3">
              <AnimatedLogo className="h-12 w-auto" />
              <LanguagePill className="glass-chip" />
            </div>
            <span className="sr-only">{t("AngelCheck Connect")}</span>
          </div>
          <div className="cx-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            {invited ? <p className="mb-3 rounded-[1.6rem] bg-navy-900/80 px-5 py-4 text-[15.5px] leading-snug text-white">{t("You’ve been invited to follow someone’s visits. Sign in with the email address your invite came to. There’s nothing to install.")}</p> : null}
            <SignIn ready={ready} demo={demoMode()} />
          </div>
        </div>
      </div>
      {ready && !invited ? <InstallPopup wait={5500} /> : null}
      {ready ? <Guide role={null} who="new" seen={[]} /> : null}
    </main>
  );
}
