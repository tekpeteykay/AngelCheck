# AngelCheck website

Next.js 16 (App Router) + Tailwind CSS 4, Supabase for data, Stripe for payments, ready for Vercel.

## Run it locally

```bash
npm install
copy .env.example .env.local   # Windows (use `cp` on Mac/Linux)
npm run dev
```

Open http://localhost:3000.

With no Supabase keys, every form still works: submissions are saved to `.data/store.json`.

## Admin area

http://localhost:3000/admin. The password is `ADMIN_PASSWORD` in `.env.local` (default `angelcheck-admin`, change it).

In the admin you can:

- see every enquiry, welfare request, partnership, careers and register-interest submission
- change a request's status (new, screening, accepted, declined, closed)
- create a **Stripe payment link** for a screened request (the brief says no payment before suitability is confirmed)
- edit plan names, allowances and prices, which update the site straight away

## Connect Supabase

1. Create a project at supabase.com.
2. Open the SQL editor and run `supabase/migrations/0001_init.sql`. It creates the tables and seeds all plans and prices. Then run `supabase/migrations/0002_bookings.sql` (adds online bookings). If you already ran 0001 before, just run 0002.
3. In Project Settings → API, copy the Project URL and the `service_role` key into `.env.local` as `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Restart `npm run dev`. The admin header will say "Data: Supabase".

## Book & pay online (the purchase flow)

Open **/book** (also "Book Online" in the menu, "Book This Plan" on every plan card, and "Book Now" on service pages).

1. Choose a regular plan, international plan or one-off visit.
2. Enter your details. The postcode is checked against the coverage areas.
3. Review, accept the terms, and click **Pay securely**.

The booking is saved (reference `BKG-...`, visible in `/admin`), then the customer goes to payment.

- **Without a Stripe key (now):** you land on the AngelCheck checkout page with a **Test payment** button. It only appears on localhost, and it marks the booking as paid so you can test the whole journey.
- **With a Stripe key (live):** the same button sends the customer straight to real Stripe Checkout. Nothing else changes.

Welfare checks are not sold online. They still go through screening first, and you send a payment link from `/admin`.

Social links in the footer use placeholder handles. Set `NEXT_PUBLIC_SOCIAL_FACEBOOK`, `_INSTAGRAM`, `_LINKEDIN` and `_YOUTUBE` in `.env.local` (or edit `src/lib/content.ts`).

## Connect Stripe (test mode)

1. In the Stripe dashboard (test mode), copy the secret key `sk_test_...` into `STRIPE_SECRET_KEY`.
2. Restart the dev server.
3. Submit an enquiry from **Plans & Pricing → Choose Your Plan**, then in `/admin` click **Create Stripe payment link** and open it.
4. Pay with test card `4242 4242 4242 4242`, any future date and any CVC.

How payments work:

- Subscriptions bill **every 4 weeks** (13 periods a year), using Stripe's `week × 4` interval.
- The founding customer offer (first 50 customers) is applied as a Stripe coupon for the first 3 months, then the standard rate applies automatically.
- One-off visits and welfare checks are single payments.
- The success page confirms the payment. For production, also add a webhook:
  `stripe listen --forward-to localhost:3000/api/stripe/webhook` locally, or in Stripe add an endpoint `https://YOUR-DOMAIN/api/stripe/webhook` for `checkout.session.completed` and `customer.subscription.deleted`, and set `STRIPE_WEBHOOK_SECRET`.

## Deploy to Vercel

The code is on GitHub at `tekpeteykay/AngelCheck` (branch `main`). Vercel needs no extra config files.

1. In Vercel: **Add New → Project → Import** `tekpeteykay/AngelCheck`. Framework preset: Next.js (auto). Leave build settings as they are.
2. Under **Environment Variables**, add:
   - `ADMIN_PASSWORD` (8+ characters, required to use /admin)
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (required in production: Vercel cannot keep files, so without Supabase submissions are lost)
   - `NEXT_PUBLIC_SITE_URL` = your live address, e.g. `https://angelcheck.co.uk` (if left out, the Vercel address is used)
   - Later: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_SOCIAL_*`
3. Click **Deploy**. Every push to `main` redeploys automatically.
4. Custom domain: Project → Settings → Domains → add the domain and follow the DNS steps.
5. Stripe webhook (when you add keys): in Stripe add an endpoint `https://YOUR-DOMAIN/api/stripe/webhook` for `checkout.session.completed` and `customer.subscription.deleted`, then put its signing secret in `STRIPE_WEBHOOK_SECRET` and redeploy.

On the live site the "Test payment" button never appears. Until a Stripe key is added, checkout says online payment isn't switched on yet.

## Where to edit things

- Website copy: `src/lib/content.ts` (taken from the client brief)
- Default prices: `src/lib/pricing.ts` (or edit them in `/admin` once Supabase is connected)
- Coverage postcodes: `src/lib/coverage.ts`
- Legal page drafts: `src/lib/legal.ts` (need client-approved wording before launch)
- Icons: `src/components/Icon.tsx` (a custom set drawn for AngelCheck, not from an icon library)
- Photos: `public/images` (free Pexels stock, see `public/images/CREDITS.md`; replace with AngelCheck photography before launch)

## Before go-live (from the brief)

Confirm the company name and number, phone, office and hours, domain and email addresses, VAT, cancellation and refund terms, real coverage, social links, and the legal page wording.
