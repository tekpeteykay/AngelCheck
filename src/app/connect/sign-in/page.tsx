import { redirect } from "next/navigation";
import { AnimatedLogo } from "@/components/AnimatedLogo";
import { Guide } from "@/components/app/Guide";
import { PhoneCode, PhonesOnly } from "@/components/app/PhonesOnly";
import { TouchCheck } from "@/components/app/TouchCheck";
import { onComputer } from "@/lib/app/device";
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
  const computer = await onComputer();
  // Only families are invited to follow someone, and they need their phone.
  if (computer && invited) return <PhonesOnly to="/connect/sign-in?invited=1" />;
  return (
    <main className="cx-welcome fixed inset-0 isolate bg-navy-900">
      <WelcomeBar />
      {computer ? <TouchCheck /> : null}
      <WelcomeSlides photos={welcomePhotos} />
      <div className="no-scrollbar h-full overflow-y-auto overscroll-contain">
        <div className="flex min-h-full flex-col justify-between">
          <div className={`cx-top px-6 pb-6 ${computer ? "mx-auto w-full max-w-[64rem] lg:pt-8" : "cx-col"}`}>
            <div className="flex items-center justify-between gap-3">
              <AnimatedLogo className="h-12 w-auto" />
              <LanguagePill className="glass-chip" />
            </div>
            <span className="sr-only">{t("AngelCheck Connect")}</span>
          </div>
          <div className={`px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] ${computer ? "mx-auto grid w-full max-w-[64rem] items-end gap-5 px-6 lg:grid-cols-[1fr_27rem] lg:pb-14" : "cx-col"}`}>
            {computer ? (
              <section className="glass-clear glass-deep flex items-center gap-6 rounded-[2.2rem] p-6 max-lg:order-2">
                <PhoneCode to="/connect/sign-in?install=1" size={148} />
                <div>
                  <h2 className="text-[22px] font-semibold leading-tight">{t("Booking visits, or making them?")}</h2>
                  <p className="mt-2 text-[16px] leading-relaxed text-white/85">{t("For families and visitors, the app is only available on mobile for now. Point your phone’s camera at this code to open it there.")}</p>
                </div>
              </section>
            ) : null}
            {invited ? <p className="mb-3 rounded-[1.6rem] bg-navy-900/80 px-5 py-4 text-[15.5px] leading-snug text-white">{t("You’ve been invited to follow someone’s visits. Sign in with the email address your invite came to. There’s nothing to install.")}</p> : null}
            <SignIn ready={ready} demo={demoMode()} computer={computer} />
          </div>
        </div>
      </div>
      {ready && !invited ? <InstallPopup wait={5500} /> : null}
      {ready ? <Guide role={null} who="new" seen={[]} /> : null}
    </main>
  );
}
