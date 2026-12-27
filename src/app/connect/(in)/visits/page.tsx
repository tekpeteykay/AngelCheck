import { nowMs } from "@/lib/app/time";
import { Empty, Heading, Top } from "@/components/app/kit";
import { VisitRow } from "@/components/app/VisitCard";
import { Live } from "@/components/app/client";
import { WeekBoard } from "@/components/app/WeekBoard";
import { WeekStrip } from "@/components/app/WeekStrip";
import { LiquidButton } from "@/components/LiquidButton";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { fillFor, viewVisits, visitsFor } from "@/lib/app/visits";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Visits"));

export default async function Visits() {
  const t = await getAppT();
  const me = await requireUser();
  if (me.role === "client") await fillFor(me);
  const day = 86400_000;
  const all = await viewVisits(await visitsFor(me, { from: nowMs() - 90 * day, to: nowMs() + 190 * day }), me);
  const show = me.role === "client" ? "person" : "both";
  const today = nowMs() - 3 * 3600_000;
  const ahead = all.filter((v) => Date.parse(v.starts_at) >= today && !["cancelled", "finished", "no_answer"].includes(v.status));
  const past = all.filter((v) => !ahead.includes(v)).reverse();
  const inWeek = all.filter((v) => v.status !== "cancelled");
  const office = me.role === "office";
  return (
    <main className="cx-page cx-page-wide">
      <Live every={60} />
      <Top title={me.role === "staff" ? t("Your diary") : t("Visits")} right={me.role === "client" || me.role === "office" ? <LiquidButton data-guide="new" href="/connect/book" size="sm" variant="navy" icon="plus">{t("Book")}</LiquidButton> : null} />
      {all.length ? (
        <div className="cx-in space-y-7">
          {office ? <div className="hidden lg:block"><WeekBoard visits={inWeek} /></div> : null}
          <div className={office ? "lg:hidden" : undefined}><WeekStrip visits={inWeek.map((v) => ({ id: v.id, at: v.starts_at }))} empty={t("Nothing on this day.")} bookLink={me.role === "client"}>
            {inWeek.map((v) => <VisitRow key={v.id} v={v} show={show} />)}
          </WeekStrip></div>
          <div className="cx-split space-y-7">
          {ahead.length ? (
            <section>
              <Heading>{t("Coming up")}</Heading>
              <div data-guide="hold" className="tray space-y-2">{ahead.slice(0, 30).map((v) => <VisitRow key={v.id} v={v} show={show} />)}</div>
            </section>
          ) : null}
          {past.length ? (
            <section>
              <Heading>{t("Past visits")}</Heading>
              <div data-guide={ahead.length ? undefined : "hold"} className="tray space-y-2">{past.slice(0, 30).map((v) => <VisitRow key={v.id} v={v} show={show} />)}</div>
            </section>
          ) : null}
          </div>
        </div>
      ) : (
        <Empty icon="diary" title={t("No visits yet")} text={me.role === "staff" ? t("Visits that are yours will show here. You can also offer to take one.") : t("Book the first one. It takes about a minute.")}>
          {me.role === "staff" ? <LiquidButton href="/connect/available">{t("See available visits")}</LiquidButton> : <LiquidButton href="/connect/book" data-guide="start">{t("Book a visit")}</LiquidButton>}
        </Empty>
      )}
    </main>
  );
}
