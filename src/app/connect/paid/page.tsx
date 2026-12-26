import { redirect } from "next/navigation";
import { getAppT, requireUser } from "@/lib/app/auth";
import { series } from "@/lib/app/store";
import { fillSeries } from "@/lib/app/visits";
import { getPaymentLink, updatePaymentLink } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { ComeBack } from "@/components/app/ComeBack";
import { Empty } from "@/components/app/kit";
import { LiquidButton } from "@/components/LiquidButton";

export const dynamic = "force-dynamic";

/** Where the payment page sends people back to. Confirms the payment, then opens what they paid for. */
export default async function Paid({ searchParams }: PageProps<"/connect/paid">) {
  const t = await getAppT();
  const me = await requireUser();
  const sp = await searchParams;
  const id = typeof sp.session_id === "string" ? sp.session_id : "";
  const back = typeof sp.back === "string" && /^\/connect\/[\w/-]*$/.test(sp.back) ? sp.back : "/connect";
  const s = stripe();
  let paid = false;
  if (s && id) {
    try {
      const session = await s.checkout.sessions.retrieve(id);
      const link = await getPaymentLink(session.metadata?.token || session.client_reference_id || "");
      if (link && link.customer_email.toLowerCase() === me.email && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
        paid = true;
        // Stripe also tells the website directly; whichever arrives first marks it paid.
        if (link.status === "pending")
          await updatePaymentLink(link.token, {
            status: "paid",
            paid_at: new Date().toISOString(),
            stripe_customer_id: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
            stripe_subscription_id: typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null,
          });
        for (const x of await series.list({ eq: { pay_token: link.token } })) await fillSeries(x);
      }
    } catch (e) {
      console.error("[connect] paid", e);
    }
  }
  if (paid) redirect(`${back}?paid=1`);
  return (
    <main className="cx-col flex min-h-svh items-center px-5">
      <ComeBack forget />
      <Empty icon="clock" title={t("We’re checking your payment")} text={t("This can take a minute. We’ll email you as soon as it’s confirmed. You won’t be charged twice.")}>
        <LiquidButton href={back} variant="navy">{t("See my booking")}</LiquidButton>
      </Empty>
    </main>
  );
}
