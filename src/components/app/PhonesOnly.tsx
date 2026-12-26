import QRCode from "qrcode";
import { AnimatedLogo } from "@/components/AnimatedLogo";
import { getAppT } from "@/lib/app/auth";
import { siteUrl } from "@/lib/stripe";
import { Outside } from "./client";
import { LanguagePill } from "./Language";
import { withParts } from "./parts";
import { SignOutButton } from "./PushToggle";
import { TouchCheck } from "./TouchCheck";

/** A square code that opens a page of the app on the phone it is scanned with. */
export async function PhoneCode({ to, size = 200 }: { to: string; size?: number }) {
  const code = await QRCode.toString(siteUrl() + to, { type: "svg", margin: 1, color: { dark: "#081540", light: "#ffffff" } });
  return <span aria-hidden className="block shrink-0 overflow-hidden rounded-[1.4rem] bg-white p-2 [&>svg]:block [&>svg]:h-full [&>svg]:w-full" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: code }} />;
}

/** What families and visitors see on a computer, in place of the app. `email` is who is signed in, if anyone is. */
export async function PhonesOnly({ to = "/connect/sign-in?install=1", email }: { to?: string; email?: string }) {
  const t = await getAppT();
  return (
    <main className="flex min-h-svh items-center justify-center bg-navy-900 px-5 py-10 text-white">
      <TouchCheck />
      <div className="cx-in w-full max-w-[56rem]">
        <div className="mb-8 flex items-center justify-between gap-4"><AnimatedLogo className="h-14 w-auto" /><LanguagePill className="glass-chip" /></div>
        <section className="mist-navy grid items-center gap-9 rounded-[2.4rem] p-8 ring-1 ring-white/10 md:grid-cols-[1fr_auto] md:p-12">
          <div>
            <h1 className="text-balance text-[36px] font-semibold leading-[1.1]">{t("AngelCheck Connect is only available on mobile for now")}</h1>
            <p className="mt-4 max-w-[30rem] text-[18px] leading-relaxed text-white/85">{t("Please open it on your phone. Point your phone’s camera at this code and tap the link that appears.")}</p>
            <p className="mt-5 text-[16px] leading-relaxed text-white/85">{t("Or type this address on your phone:")}<strong dir="ltr" className="mt-0.5 block select-all break-all font-display text-[19px] font-semibold text-lime-400 rtl:text-right">{siteUrl().replace(/^https?:\/\//, "")}/connect</strong></p>
          </div>
          <PhoneCode to={to} size={232} />
        </section>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-2 text-[15px] text-white/80">
          <p className="max-w-[34rem] leading-relaxed">{withParts(t("AngelCheck isn’t an emergency service. If someone is in danger, [call 999]."), (words) => <a href="tel:999" className="font-semibold underline">{words}</a>)} <Outside href="mailto:hello@angelcheck.org" className="whitespace-nowrap font-semibold underline">{t("Email our team")}</Outside></p>
          {email ? <div className="flex items-center gap-4"><span dir="ltr" className="max-w-56 truncate">{email}</span><SignOutButton light /></div> : null}
        </div>
      </div>
    </main>
  );
}
