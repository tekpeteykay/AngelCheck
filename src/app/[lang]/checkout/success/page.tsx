import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { ForgetDraft } from "@/components/forms/ForgetDraft";
import { Icon } from "@/components/Icon";
import { Container, Cta } from "@/components/ui";
import { getContent, getT } from "@/lib/i18n/site";
import { getPaymentLink, updatePaymentLink } from "@/lib/db";
import { stripe } from "@/lib/stripe";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Thank you"), robots: { index: false } };
}
export const dynamic = "force-dynamic";

export default async function SuccessPage({ searchParams }: PageProps<"/[lang]/checkout/success">) {
  const sp = await searchParams;
  const id = typeof sp.session_id === "string" ? sp.session_id : "";
  let ok = false;
  let email: string | null = null;
  let billing: string | null = null;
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
      if (ok && token && session.customer) billing = `/billing/${token}`;
      if (ok && token && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
        // Only a payment still waiting: opening this page again must not undo a later refund or cancellation.
        if ((await getPaymentLink(token))?.status === "pending") await updatePaymentLink(token, {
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
  const tr = await getT();
  const content = await getContent();
  const t = content.checkout.success;
  const note = content.forms.thanks.checkEmail;
  return (
    <>
      {ok ? <ForgetDraft id="book" /> : null}
      <PageHero tag={t.tag} title={ok ? t.title : t.pendingTitle} lead={ok ? (demo ? `Test payment recorded for ${email}. With a live Stripe key, the customer pays on Stripe and gets a receipt by email.` : `${t.text}${email ? ` ${tr("A receipt has been sent to {email}.", { email })}` : ""}`) : tr("If you completed checkout, you’ll receive a confirmation email from Stripe shortly.")} />
      <section className="py-16">
        <Container className="max-w-2xl text-center">
          <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-lime-500 text-navy-900"><Icon name="heartCheck" size={30} /></span>
          <p className="mt-6 font-display text-[24px] text-navy-900">{t.closing}</p>
          {ok && note ? <p className="mx-auto mt-4 max-w-xl text-[14px] leading-relaxed text-navy-900/65">{note}</p> : null}
          <div className="mt-8 flex justify-center gap-3">
            <Cta c={t.button} variant="navy" />
            {billing ? (
              <a href={billing} className="inline-flex h-12 items-center rounded-full border border-navy-900/20 px-6 text-[14.5px] font-semibold text-navy-900 hover:border-navy-900/50">
                {tr("Manage billing")}
              </a>
            ) : null}
          </div>
        </Container>
      </section>
    </>
  );
}
