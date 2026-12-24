import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { Honeypot } from "@/components/forms/FormKit";
import { Container } from "@/components/ui";
import { getContent, getLang, getT } from "@/lib/i18n/site";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Manage billing"), robots: { index: false } };
}

const errors: Record<string, string> = {
  email: "Please enter a valid email address.",
  busy: "Too many attempts. Please try again in an hour.",
  check: "Please complete the security check and try again.",
};

export default async function BillingPage({ searchParams }: PageProps<"/[lang]/billing">) {
  const sp = await searchParams;
  const tr = await getT();
  const t = (await getContent()).checkout.billing;
  const err = typeof sp.error === "string" ? errors[sp.error] : null;
  return (
    <>
      <PageHero tag={t.tag} title={t.title} lead={t.lead} />
      <section className="py-16">
        <Container className="max-w-xl">
          {sp.missing ? <p role="status" className="mb-4 rounded-2xl bg-white px-5 py-4 text-[14.5px] text-navy-900">{t.noBilling}</p> : null}
          {sp.sent ? (
            <p role="status" className="rounded-[1.5rem] bg-white p-7 text-[15.5px] text-navy-900">{t.sent}</p>
          ) : (
            <form action="/api/billing" method="post" className="relative space-y-4 rounded-[1.75rem] bg-white p-7 sm:p-8">
              {err ? <p role="alert" className="rounded-2xl bg-[#d2373c]/10 px-5 py-3 text-[14.5px] font-medium text-[#a3242a]">{tr(err)}</p> : null}
              <label htmlFor="billing-email" className="block text-[14px] font-semibold text-navy-900">{t.emailLabel}</label>
              <input id="billing-email" name="email" type="email" required autoComplete="email" className="field" />
              <Honeypot />
              <input type="hidden" name="lang" value={await getLang()} />
              <button type="submit" className="w-full cursor-pointer rounded-full bg-navy-800 px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-navy-700">
                {t.button}
              </button>
            </form>
          )}
        </Container>
      </section>
    </>
  );
}
