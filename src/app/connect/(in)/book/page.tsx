import { redirect } from "next/navigation";
import { BookFlow, type Offer } from "@/components/app/BookFlow";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { cameraSettings } from "@/lib/app/store";
import { mini, peopleFor, planMinutes, planRhythm, planSpec, plansOf, unpaidTokens, visitorsOf } from "@/lib/app/visits";
import { isBookable, simulationAllowed } from "@/lib/checkout";
import { getContent } from "@/lib/cms";
import { checkVisitPostcode } from "@/lib/coverage";
import { countFoundingCustomers, getPlans } from "@/lib/db";
import { FOUNDING_CUSTOMER_LIMIT, FOUNDING_OFFER_MONTHS } from "@/lib/pricing";
import { stripe } from "@/lib/stripe";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Book a visit"));

export default async function Book({ searchParams }: PageProps<"/connect/book">) {
  const t = await getAppT();
  const me = await requireUser("client", "office");
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const list = (await peopleFor(me)).filter((a) => a.canBook);
  if (!list.length && me.role === "client") redirect("/connect/family/new?next=book");
  const [plans, founded, mine, met, filming, unpaid] = await Promise.all([getPlans(), countFoundingCustomers(), me.role === "client" ? plansOf(me) : [], me.role === "client" ? visitorsOf(me) : [], cameraSettings(), me.role === "client" ? unpaidTokens(me) : []]);
  const left = one("unpaid") && /^\/connect\/[\w/-]*$/.test(one("back")) ? { token: one("unpaid"), back: one("back") } : null;
  const { areas } = (await getContent()).settings.coverage;
  const early = founded < FOUNDING_CUSTOMER_LIMIT;
  const offers: Offer[] = plans.filter(isBookable).flatMap((p) => {
    const spec = planSpec(p);
    if (p.kind !== "one-off" && !spec) return []; // sold on the website, but the app can't tell how many visits it has
    const rhythm = spec && p.kind !== "one-off" ? planRhythm(spec) : null;
    return [{
      id: p.id,
      kind: p.kind,
      name: t(p.name),
      summary: t(p.summary),
      allowance: t(p.allowance),
      minutes: planMinutes(p),
      price: early && p.introPence ? p.introPence : p.standardPence,
      after: early && p.introPence && p.kind !== "one-off" ? { price: p.standardPence, months: FOUNDING_OFFER_MONTHS } : null,
      days: rhythm?.days ?? 0,
      everyWeeks: rhythm?.everyWeeks ?? 1,
      weekdays: !!spec?.weekdays,
      best: !!p.highlight,
    }];
  });
  return (
    <BookFlow
      draft={`app-book:${me.id}`}
      office={me.role === "office"}
      camera={filming.on}
      people={list.map(({ person: p, mine: added }) => ({ ...mini(p), mine: added || me.role === "office", me: me.role === "client" && p.relationship === "Me" && p.owner_id === me.id, address: [p.address_line, p.town, p.postcode].filter(Boolean).join(", "), town: p.town, cover: checkVisitPostcode(p.postcode, areas).status }))}
      offers={offers}
      plans={mine.filter((p) => p.status === "paid" && p.left > 0).map((p) => ({ token: p.token, name: t(p.name), minutes: p.minutes, left: p.left, total: p.total }))}
      visitors={met.filter((u) => u.active).slice(0, 6).map(mini)}
      start={{ who: one("who"), day: one("day"), staff: one("staff") }}
      unpaid={unpaid}
      left={left}
      pay={stripe() ? "now" : simulationAllowed() ? "test" : "later"}
    />
  );
}
