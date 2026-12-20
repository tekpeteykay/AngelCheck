import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Icon } from "@/components/Icon";
import { Container, CtaButton } from "@/components/ui";
import { getPaymentLink, updatePaymentLink } from "@/lib/db";
import { stripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  const sp = await searchParams;
  const id = typeof sp.session_id === "string" ? sp.session_id : "";
  let ok = false;
  let email: string | null = null;
  const demo = typeof sp.demo === "string" ? await getPaymentLink(sp.demo) : null;
  if (demo && demo.status === "paid") {
    ok = true;
    email = demo.customer_email;
  }
  const s = stripe();
  if (s && id) {
    try {
      const session = await s.checkout.sessions.retrieve(id);
      email = session.customer_details?.email ?? session.customer_email ?? null;
      ok = session.status === "complete";
      const token = session.metadata?.token || session.client_reference_id;
      // Also confirm here so local testing works without the webhook.
      if (ok && token && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
        await updatePaymentLink(token, {
          status: "paid",
          paid_at: new Date().toISOString(),
          stripe_customer_id: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
          stripe_subscription_id: typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null,
        });
      }
    } catch (e) {
      console.error("[success]", e);
    }
  }
  return (
    <>
      <PageHero tag="Thank you" title={ok ? "Welcome to AngelCheck." : "We’re confirming your payment."} lead={ok ? (demo ? `Test payment recorded for ${email}. With a live Stripe key, the customer pays on Stripe and gets a receipt by email.` : `Your payment was successful${email ? ` and a receipt has been sent to ${email}` : ""}. Our team will be in touch to confirm your first visit.`) : "If you completed checkout, you’ll receive a confirmation email from Stripe shortly."} />
      <section className="py-16">
        <Container className="max-w-2xl text-center">
          <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="heartCheck" size={30} /></span>
          <p className="mt-6 font-display text-[24px] text-navy-900">Every visit has a purpose. Every connection has meaning. Every person matters.</p>
          <div className="mt-8 flex justify-center gap-3">
            <CtaButton href="/" variant="navy">Back to Home</CtaButton>
          </div>
        </Container>
      </section>
    </>
  );
}
