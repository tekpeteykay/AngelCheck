import type { Metadata } from "next";
import { Icon, type IconName } from "@/components/Icon";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Rich } from "@/components/Rich";
import { Container, Cta, cx } from "@/components/ui";
import { getCms, pageMeta } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("staySafe");
}

const cards: { key: "genuine" | "never" | "unsure" | "report"; icon: IconName; box: string; badge: string; mark: string; link: string }[] = [
  { key: "genuine", icon: "heartCheck", box: "bg-lime-500 text-navy-900", badge: "bg-navy-900 text-lime-400", mark: "text-navy-900", link: "font-semibold underline underline-offset-2" },
  { key: "never", icon: "alert", box: "bg-navy-900 text-white", badge: "bg-lime-500 text-navy-900", mark: "text-lime-400", link: "font-semibold text-lime-400 underline underline-offset-2" },
  { key: "unsure", icon: "shieldLeaf", box: "bg-indigo-brand text-white", badge: "bg-lime-500 text-navy-900", mark: "text-lime-400", link: "font-semibold text-lime-400 underline underline-offset-2" },
  { key: "report", icon: "chat", box: "bg-lime-300 text-navy-900", badge: "bg-navy-900 text-lime-400", mark: "text-navy-900", link: "font-semibold underline underline-offset-2" },
];

export default async function StaySafePage() {
  const cms = await getCms();
  const t = cms.c.staySafe;
  const on = (s: string) => !cms.hidden[`staySafe.${s}`];
  return (
    <>
      {on("hero") ? (
        <PageHero tag={t.hero.tag} title={t.hero.title} lead={<Rich text={t.hero.lead} />}>
          <Cta c={t.hero.button} />
        </PageHero>
      ) : <div className="h-28" />}
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-4 lg:grid-cols-2">
            {cards.filter((c) => on(c.key)).map((c, n) => (
              <Reveal key={c.key} delay={(n % 2) * 120} className={cx("rounded-[1.75rem] p-7 sm:p-10", c.box)}>
                <span className={cx("inline-flex h-14 w-14 items-center justify-center rounded-full", c.badge)}><Icon name={c.icon} size={26} /></span>
                <h2 className="mt-7 text-[28px] font-medium leading-[1.15] sm:text-[34px]">{t[c.key].title}</h2>
                {/* Large, plain text: many readers of this page are older. */}
                <ul className="mt-6 space-y-4">
                  {t[c.key].points.map((p, i) => (
                    <li key={i} className="flex items-start gap-3 text-[17.5px] leading-relaxed">
                      <Icon name={c.key === "never" ? "close" : "tick"} size={20} className={cx("mt-1 shrink-0", c.mark)} />
                      <span className="min-w-0 break-words"><Rich text={p} linkClassName={c.link} /></span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
