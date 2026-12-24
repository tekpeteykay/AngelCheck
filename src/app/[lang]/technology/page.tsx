import type { Metadata } from "next";
import QRCode from "qrcode";
import { AppInstallButton, AppInstallPopup, InstallCard } from "@/components/AppInstall";
import { catchInstall } from "@/components/app/catch-install";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { PhoneMockups } from "@/components/PhoneMockups";
import { InterestForm } from "@/components/forms/InterestForm";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { Container, Cta, Tag } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";
import { siteUrl } from "@/lib/stripe";

export async function generateMetadata(): Promise<Metadata> {
  // The app's own manifest, so phones can install it straight from this page.
  return { ...(await pageMeta("technology")), manifest: "/connect/manifest.webmanifest" };
}

export default async function TechnologyPage() {
  const cms = await getCms();
  const t = cms.c.technology;
  const on = (s: string) => !cms.hidden[`technology.${s}`];
  const i = t.install;
  const words = { button: i.button, open: i.openButton };
  const code = await QRCode.toString(`${siteUrl()}/connect/sign-in?install=1`, { type: "svg", margin: 1, color: { dark: "#081540", light: "#ffffff" } });
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: catchInstall }} />
      {on("install") ? <AppInstallPopup words={{ ...words, title: i.title, text: i.text, later: i.later }} /> : null}
      {on("hero") ? (
        <PageHero tag={t.hero.tag} title={t.hero.title} lead={<Rich text={t.hero.lead} />}>
          <Cta c={t.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}

      {on("intro") || on("phones") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid items-center gap-16 lg:grid-cols-2">
              {on("intro") ? (
                <Reveal>
                  <Tag>{t.intro.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] text-navy-900 sm:text-[42px]">{t.intro.title}</h2>
                  <p className="mt-6 text-[16.5px] leading-relaxed text-navy-900/70"><Rich text={t.intro.text} /></p>
                </Reveal>
              ) : <div />}
              {on("phones") ? (
                <Reveal delay={120} className="pb-6">
                  <PhoneMockups t={t.phones} logo={cms.c.settings.brand.logo} />
                </Reveal>
              ) : null}
            </div>
          </Container>
        </section>
      ) : null}

      {on("install") ? (
        <section id="install" className="scroll-mt-24 px-2 pb-3 sm:px-3">
          <Reveal className="relative isolate overflow-hidden rounded-[1.6rem] bg-navy-900 px-5 py-14 text-white sm:rounded-[2rem] sm:px-12 sm:py-20">
            <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_95%_0%,rgba(181,230,24,0.55),transparent),radial-gradient(55%_70%_at_0%_100%,rgba(36,70,200,0.75),transparent)]" />
            <div className="mx-auto max-w-6xl">
              <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <Tag tone="dark">{i.tag}</Tag>
                  <h2 className="mt-6 text-[32px] font-medium leading-[1.1] sm:text-[44px]">{i.title}</h2>
                  <p className="mt-4 text-[17px] leading-relaxed text-white/80"><Rich text={i.text} /></p>
                  <div className="mt-8"><AppInstallButton words={words} /></div>
                </div>
                <div className="hidden items-center gap-5 lg:flex">
                  <p className="max-w-[11rem] text-end text-[15.5px] leading-snug text-white/80">{i.computer}</p>
                  <div aria-hidden className="h-36 w-36 shrink-0 overflow-hidden rounded-[1.4rem] bg-white p-2 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: code }} />
                </div>
              </div>
              <div className="mt-10 grid gap-3 md:grid-cols-2">
                <InstallCard title={i.androidTitle} steps={i.androidSteps.map((s, n) => <Rich key={n} text={s} />)} icons={["download", "tick", "dots"]} />
                <InstallCard title={i.iphoneTitle} steps={i.iphoneSteps.map((s, n) => <Rich key={n} text={s} />)} icons={["download", "share", "tick"]} />
              </div>
            </div>
          </Reveal>
        </section>
      ) : null}

      {on("apps") ? (
        <section className="px-2 sm:px-3">
          <div className="grid gap-3 lg:grid-cols-2">
            <Reveal className="rounded-[1.6rem] bg-lime-500 p-8 sm:rounded-[2rem] sm:p-12">
              <Tag tone="lime">{t.apps.familyTag}</Tag>
              <ul className="mt-8 space-y-3">
                {t.apps.family.map((f, n) => (
                  <li key={n} className="flex items-start gap-3 rounded-2xl bg-white/50 px-4 py-3.5 text-[15.5px] text-navy-900">
                    <Icon name="heartCheck" size={20} className="mt-0.5 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120} className="rounded-[1.6rem] bg-navy-900 p-8 text-white sm:rounded-[2rem] sm:p-12">
              <Tag tone="dark">{t.apps.staffTag}</Tag>
              <ul className="mt-8 space-y-3">
                {t.apps.staff.map((f, n) => (
                  <li key={n} className="flex items-start gap-3 rounded-2xl bg-white/[0.07] px-4 py-3.5 text-[15.5px]">
                    <Icon name="pinCheck" size={20} className="mt-0.5 shrink-0 text-lime-400" /> {f}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>
      ) : null}

      {on("privacy") || on("connect") ? (
        <section className="py-20 sm:py-28">
          <Container>
            <div className="grid gap-4 lg:grid-cols-2">
              {on("privacy") ? (
                <Reveal className="rounded-[1.75rem] bg-white p-8 sm:p-10">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-lime-400"><Icon name="lockHeart" size={26} /></span>
                  <h2 className="mt-8 text-[28px] font-medium text-navy-900 sm:text-[34px]">{t.privacy.title}</h2>
                  <p className="mt-4 text-[16px] leading-relaxed text-navy-900/70"><Rich text={t.privacy.text} /></p>
                </Reveal>
              ) : null}
              {on("connect") ? (
                <Reveal delay={120} id="connect" className="scroll-mt-28 rounded-[1.75rem] bg-indigo-brand p-8 text-white sm:p-10">
                  <h2 className="text-[28px] font-medium sm:text-[34px]">{t.connect.title}</h2>
                  <p className="mt-3 text-[15.5px] text-white/70"><Rich text={t.connect.text} /></p>
                  <div className="mt-6">
                    <InterestForm kind="connect-interest" cta={t.connect.button} />
                  </div>
                </Reveal>
              ) : null}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  );
}
