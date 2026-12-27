import { askToDelete, openBilling, setPhoto, signOutEverywhere } from "../../actions";
import { AppIcon, type AppIconName } from "@/components/app/AppIcon";
import { ActionButton, Outside, PhotoButton } from "@/components/app/client";
import { Avatar, Heading, LinkRow, Top } from "@/components/app/kit";
import { GuideRow } from "@/components/app/Guide";
import { PushSwitch, SignOutButton } from "@/components/app/PushToggle";
import { EffectsRow } from "@/components/app/Effects";
import { ThemeRow } from "@/components/app/Theme";
import { CheckSwitch, EditMe, EmailSwitch, InstallRow, OfficePhones } from "@/components/app/YouParts";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { appKeys, appSettings, cameraSettings } from "@/lib/app/store";
import { friendlyDay } from "@/lib/app/time";
import { plansOf } from "@/lib/app/visits";
import { say } from "@/lib/i18n/translate";
import { smsConfigured } from "@/lib/sms";
import { LookButton } from "@/components/app/org/OfficeOrg";
import { LanguageRow } from "@/components/app/Language";

export const generateMetadata = () => titled(say("You"));

export default async function You() {
  const t = await getAppT();
  const me = await requireUser();
  const [keys, plans, settings, filming] = await Promise.all([appKeys(), me.role === "client" ? plansOf(me) : [], appSettings(), cameraSettings()]);
  return (
    <main className="cx-page cx-page-wide">
      <Top title={t("You")} />
      <div className="cx-split space-y-7">
        <div className="cx-in space-y-7">
        <section className="mist-navy flex items-center gap-4 rounded-[2rem] p-5">
          <PhotoButton save={setPhoto.bind(null, "u", me.id)}><Avatar who={me} size={78} className="ring-[3px] ring-white/40" /></PhotoButton>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[21px] font-semibold">{me.name}</h2>
            <p className="truncate text-[14.5px] text-white/75">{me.email}</p>
            <EditMe name={me.name} phone={me.phone ?? ""} />
          </div>
        </section>

        {me.role === "staff" ? <div className="tray"><LinkRow guide="profile" href={`/connect/visitors/${me.id}`} icon="badge" title={t("Your profile")} sub={t("What families see about you")} /></div> : null}

        {plans.length ? (
          <section>
            <Heading>{t("Your plan")}</Heading>
            <div className="tray space-y-2">
              {plans.map((p) => (
                <div key={p.token} className="leaf p-4">
                  <p className="font-display text-[18px] font-semibold text-fg">{t(p.name)}</p>
                  <p className="mt-0.5 text-[14.5px] text-fg/70">{t(p.allowance)}</p>
                  <p className={`mt-0.5 text-[14.5px] ${p.status === "past_due" ? "font-semibold text-bad" : "text-fg/70"}`}>{p.status === "past_due" ? t("Your last payment didn’t go through.") : t("Next 4 weeks: {day}", { day: friendlyDay(p.renews, t) })}</p>
                  <ActionButton sm tone={p.status === "past_due" ? "navy" : "line"} icon="card" className="mt-3" run={openBilling.bind(null, p.token)}>{p.status === "past_due" ? t("Fix payment") : t("Card, receipts or cancel")}</ActionButton>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <Heading>{t("Settings")}</Heading>
          <div className="tray space-y-2">
            <PushSwitch publicKey={keys.vapidPublic} />
            {me.role !== "office" ? <EmailSwitch on={me.prefs.email !== false} /> : null}
            {me.role !== "office" ? <LanguageRow /> : null}
            <ThemeRow />
            <EffectsRow />
            <InstallRow />
            {me.role === "office" ? <OfficePhones office={settings.officePhone} alerts={settings.alertPhones} texts={smsConfigured()} /> : null}
            {me.role === "office" ? <CheckSwitch on={settings.checkUpdates} /> : null}
            {me.role === "office" ? <LinkRow href="/connect/cameras" icon="camera" title="Body cameras" sub={filming.on ? "Switched on" : "Switched off"} /> : null}
            {me.role === "office" && filming.demo ? <LinkRow href="/connect/cameras/demo" icon="play" title="Body camera demo" sub="Made-up people, nothing is saved" /> : null}
            {me.role === "office" ? <LookButton which="demo" row /> : null}
          </div>
        </section>

        </div>
        <div className="cx-in space-y-7 empty:hidden">
        <section>
          <Heading>{t("Help")}</Heading>
          <div className="tray space-y-2">
            <GuideRow who={me.id} />
            <Row href="mailto:hello@angelcheck.org" icon="mail" title={t("Email our team")} />
            <Row href="/faqs" icon="outside" title={t("Questions and answers")} sub={t("Opens in your browser")} />
            <Row href="/stay-safe" icon="shieldLeaf" title={t("Staying safe from scams")} sub={t("Opens in your browser")} />
            <Row href="/legal/privacy-policy" icon="lockHeart" title={t("Privacy notice")} sub={t("Opens in your browser")} />
          </div>
        </section>

        <section className="space-y-2.5">
          <SignOutButton />
          <div className="flex justify-center gap-2">
            <ActionButton sm tone="line" className="!border-0" run={signOutEverywhere as never} sure={{ title: t("Sign out everywhere?"), text: t("Use this if you’ve lost a phone. Every phone and computer will need a new code to get back in."), yes: t("Sign out everywhere") }}>{t("Sign out everywhere")}</ActionButton>
            {me.role !== "office" ? <ActionButton sm tone="line" className="!border-0 !text-danger" run={askToDelete} sure={{ title: t("Delete your account?"), text: t("We’ll ask our team to remove your account, the people you’ve added and your messages. We’ll email you when it’s done."), yes: t("Ask to delete") }}>{t("Delete account")}</ActionButton> : null}
          </div>
        </section>
        </div>
      </div>
    </main>
  );
}

function Row({ href, icon, title, sub }: { href: string; icon: AppIconName; title: string; sub?: string }) {
  return (
    <Outside href={href} className="leaf tap flex min-h-16 items-center gap-3.5 p-3">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well text-accent"><AppIcon name={icon} size={21} /></span>
      <span className="flex-1"><span className="block font-display text-[16px] font-semibold text-fg">{title}</span>{sub ? <span className="block text-[14px] text-fg/65">{sub}</span> : null}</span>
    </Outside>
  );
}
