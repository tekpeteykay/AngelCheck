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

## Admin area and CMS

Go to `/admin` (for example http://localhost:3000/admin).

**First sign-in:** email `owner`, password = `ADMIN_PASSWORD` from the server settings. This master login is for setup and recovery. Go to **Website logins** and create a named login for yourself and for each person at AngelCheck. Use **Editor** for people who only change content, and **Owner** for people who also manage logins.

Everything on the website can be changed from the admin, with no code:

- **Website content**: every page, split into sections. Pick a section and edit its text, buttons, links, images, icons and lists. You can add, remove, reorder and copy items such as services, FAQs, steps, slides, menu links and legal pages. Settings, the menu, footer, SEO, contact details, social links, coverage postcodes, the cookie banner, every form label, dropdown and thank-you message are all here too.
- **Show or hide** any page section with the switch at the top of the editor. The text is kept.
- **Search** for any word on the site from the top of Website content. It takes you straight to the field.
- **History**: every save is kept. Restore an earlier version, or reset a section to the original wording.
- **Live preview** next to the editor on wide screens, plus Ctrl+S to save.
- **Images**: upload photos (resized automatically), then use them in any image field.
- **Requests & bookings**: every form submission and online booking, with status and search. Create a Stripe payment link after screening.
- **Payments** and **Plans & prices** (names, inclusions, prices, order, most-popular badge).

Text fields accept `**bold**`, `[link text](/page)` and new lines. Words in `{curly}` brackets are filled in automatically.

Content is saved in Supabase (`cms_content` table, with every version in `cms_revisions`), and images in the Supabase Storage bucket `media`. Without Supabase keys it all saves to `.data/` on your computer, which is only for local testing.

Forgot password: website logins can reset their own password from the sign-in page once emails are set up (see Vercel below).

On the live site, if the Supabase keys are missing, forms and edits refuse to save (with a clear message) instead of saving somewhere temporary.

Optional: set `ADMIN_SESSION_SECRET` (any long random text) so sign-ins don't depend on the master password.

## Connect Supabase

1. Create a project at supabase.com.
2. Open the SQL editor and run `supabase/migrations/0001_init.sql`. It creates the tables and seeds all plans and prices. Then run `supabase/migrations/0002_bookings.sql` (online bookings) `supabase/migrations/0003_cms.sql` (website content, history, team logins and the image bucket) `supabase/migrations/0004_rate_limits.sql` (spam and sign-in attempt limits), `0005_media_films.sql` (homepage film uploads) and `0006_launch_safety.sql` (payment problems, founding-place reservations, activity log, two-step login). Run only the ones you haven't run yet.
3. In Project Settings → API, copy the Project URL and the `service_role` key into `.env.local` as `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Restart `npm run dev`. The admin sidebar will say "Saving to: Supabase".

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
  `stripe listen --forward-to localhost:3000/api/stripe/webhook` locally, or in Stripe add an endpoint `https://YOUR-DOMAIN/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted` and `charge.refunded`, and set `STRIPE_WEBHOOK_SECRET`.

## Deploy to Vercel

The code is on GitHub at `tekpeteykay/AngelCheck` (branch `main`). Vercel needs no extra config files.

1. In Vercel: **Add New → Project → Import** `tekpeteykay/AngelCheck`. Framework preset: Next.js (auto). Leave build settings as they are.
2. Under **Environment Variables**, add:
   - `ADMIN_PASSWORD` (8+ characters, required to use /admin; it is the master owner password)
   - `ADMIN_SESSION_SECRET` (optional, any long random text)
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (required in production: Vercel cannot keep files, so without Supabase submissions are lost)
   - `NEXT_PUBLIC_SITE_URL` = your live address, e.g. `https://angelcheck.org` (if left out, the Vercel address is used)
   - `RESEND_API_KEY` and `EMAIL_FROM`: emails to the team when a form arrives, confirmations to customers, and admin password resets. Create a free account at resend.com, verify your domain (angelcheck.org), then set `EMAIL_FROM` to just an address on it, e.g. `hello@angelcheck.org`. The sender name ("AngelCheck") is added from the CMS; a full `AngelCheck <hello@angelcheck.org>` value is accepted too. Who receives alerts, and the email wording, are in /admin → Site settings → Emails. A form can also send from its own address there (Careers uses `careers@angelcheck.org`): applicants' confirmations come from it and their replies go to it, so create an inbox for it in Resend first. It must be on the same domain as `EMAIL_FROM`.
   - `RESEND_WEBHOOK_SECRET`: alerts when a customer emails your Resend inbox (e.g. hello@angelcheck.org) directly. In Resend → Webhooks, add `https://YOUR-DOMAIN/api/resend/webhook` with only the `inbox.email.received` event, then copy its signing secret here and redeploy. Alerts go to the "All forms" and "Emails to your inbox" addresses in /admin → Site settings → Emails, never back to the inbox itself. The message text and attached files (up to 17 MB in total) are included when `RESEND_API_KEY` has full access; with a sending-only key the alert shows just the sender, subject and file names. The alert holds only the customer's own words, because replying to it quotes everything back to them. Larger files, and types that email services block such as .exe, are listed by name.
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`: Cloudflare Turnstile spam check on every form (Cloudflare dashboard → Turnstile → Add site, add your domain). Without them forms still use the hidden honeypot and attempt limits.
   - Later: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_GA_ID`
3. Click **Deploy**. Every push to `main` redeploys automatically.
4. Custom domain: Project → Settings → Domains → add the domain and follow the DNS steps.
5. Stripe webhook (when you add keys): in Stripe add an endpoint `https://YOUR-DOMAIN/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted` and `charge.refunded`, then put its signing secret in `STRIPE_WEBHOOK_SECRET` and redeploy. Also turn on the **Customer portal** (Stripe → Settings → Billing → Customer portal): customers reach it from /billing to update their card, see invoices or cancel.
6. `CRON_SECRET`: any long random text. Vercel then runs the nightly clean-up in `vercel.json` (deletes closed and declined requests after the months set in the CMS, and keeps repeating app visits in the diary) and, each afternoon, the reminder about tomorrow's visits and the team's daily summary of the app.
7. `regions` in `vercel.json` runs the site in London (`lhr1`), beside the Supabase database (`eu-west-2`). Every screen of the app asks the database several things in a row, so running it in another country makes each tap wait. If the database ever moves, change this to match.

On the live site the "Test payment" button never appears. Until a Stripe key is added, checkout says online payment isn't switched on yet.

## AngelCheck Connect (the app)

The app lives at `/connect`: an installable web app (PWA) for families, visitors and the office. It shares the website's database, plans, Stripe and Resend, but has its own layout, sign-in and home-screen icon, and never shows website pages inside itself: website links open in the phone's browser.

- **Switch it on:** run `supabase/migrations/0010_connect_app.sql` in Supabase. Until then `/connect` says "Nearly ready". Nothing new goes in Vercel: the notification and sign-in keys are made on first use and kept in the locked `app_config` table. `RESEND_API_KEY` must be set, because people sign in with a code sent by email. `CRON_SECRET` turns on the reminders.
- **Emails and notifications:** everyday news goes to people's phones and is emailed only if no phone took it. Changed or cancelled visits, no answer, worries, invites and payments are always emailed. The team gets everyday news in one summary each afternoon, except about visits in the next two days. Without `CRON_SECRET` there is no summary, so the team gets each email straight away. The choice for each message is the `email` value in `src/app/connect/actions.ts`; see `src/lib/app/notify.ts`.
- **On a computer:** families and visitors only see a message that the app is on mobile for now, with a code to scan (`src/components/app/PhonesOnly.tsx`). It goes by the machine, not the window size, so shrinking the window doesn't get round it; tablets count as mobile (`src/lib/app/device.ts`, `TouchCheck.tsx`). The office and organisations can sign in on a computer. From 1024px wide the office gets a side menu (`SideNav.tsx`), the whole week at once (`WeekBoard.tsx`) and two-column pages; below that it is the phone layout. The office's wide styles are at the end of `connect.css` and all sit under `.cx-office`: add `cx-page-wide` to a page for the full width, `cx-split` or `cx-duo` for two columns, `cx-many` for a list side by side.
- **Asking for notifications:** only in the installed app, on a phone or a computer, never in a browser tab. There, a pop-up with the app blurred behind it (`PushPopup` in `src/components/app/PushToggle.tsx`) shows after every sign-in and each time the app is opened, or picked up again after 30 minutes, until notifications are on. "Not now" closes it for that opening only, and the card on the home screen stays. If notifications are blocked it points to the phone's settings. In a browser, the row under **You** says to add the app first; someone who switched them on in a browser before can still switch them off there.
- **First-time guide:** the first time someone opens each screen, one part of it stays clear, the rest is blurred, and a few words say what to do. Steps and wording are in `src/lib/app/guide.ts`; each points at the element marked `data-guide="…"`, so a new screen needs a line there and a mark on the button. Each tip shows once per person (kept with their account and on the phone), and a tip for something that isn't on the screen yet waits until it is. It never opens over the opening logo, the notifications pop-up or a panel (`src/components/app/Guide.tsx`, `popups.ts`). **You → Show me around again** brings every tip back. Don't set `go` on a button that does something real, such as telling a family: tapping the lit part would then do it.
- **Available visits:** visitors see visits that nobody has yet (day, time, length, town and what is wanted, never the name or address) under **Available** and tap **I can do this**. The office approves with one tap on Today or on the visit, and the family is told. The office can still choose a visitor itself. Needs migration `supabase/migrations/0011_visit_offers.sql`; until then that page says "Nearly ready". Visits with an unfinished payment are left out.
- **Who sees what:** anyone can sign in as a family and sees only the people they added or were invited to. Anyone with an active website admin login is the office, using the same email.
- **Adding the team:** in the website admin, go to **Team → Add a person**, choose Visitor or Office and type their name and email. They get an emailed link that works for 7 days, answer a few short questions and are signed in. Neither can open the website admin. Editors can invite visitors; only owners can invite office people. If an email doesn't arrive, open the person and use **Send invite again** or **Get the link**. The office can also add visitors in the app (People → Visitor), which sends the same link.
- **Checking visitors:** nobody can see or be given visits until the office approves them. After joining, a visitor sends their details, a photo of their ID, how they'll show their right to work, and two referees. The office opens the person in the app (**People → the visitor → Checks and approval**) and records each check: identity, right to work, DBS, references and safeguarding training. Approve appears once all five are done. An end date on someone's right to work stops visits after that day, with reminders 8, 4 and 1 weeks before (needs `CRON_SECRET`). Approving deletes the ID photo, share code and referees' contact details, so keep your own dated copy of the right to work check. Needs `supabase/migrations/0012_vetting.sql`; without it nobody counts as approved.
- **Body cameras:** off until the office switches them on (office login → **You → Body cameras**), which needs camera names and three ticks: privacy risk assessment, privacy notice and visitor training. Families then choose when booking, visitors ask again at the door, and the family sees when it was on. The app only keeps this record. It never controls the camera or holds the video, which stays in the supplier's system, so it works with any make. The office answers questions about recordings, notes why someone opens the system, and marks recordings as deleted after deleting them there. Needs `supabase/migrations/0013_cameras.sql`; without it cameras can't be switched on. The office can also open a walk-through with made-up people (`/connect/cameras/demo`) that saves nothing and needs none of this; **Hide the demo** on the same page removes it.
  A camera also needs the office's risk assessment of that person's home first (**Body cameras → the person**, or their page). Families can ask at any time, are told the answer, and visitors are only asked to bring one after a yes. It covers all their visits until its review date, and the history is kept. Needs `supabase/migrations/0016_organisations.sql`.
- **Organisations:** councils, charities and other organisations sign in to their own screens (`/connect/org`), refer people, and follow progress with numbers, charts, a PDF, a spreadsheet and a print view. The office adds them under **People → Organisations**, invites their staff, and sets for each one how often they pay, the price for each length, whether an unanswered door is charged, and whether someone can have visits without sharing them. The organisation records that the person agreed, and what they agreed to share. Someone who keeps their visits private is counted in the totals but never named, and private notes, photos and messages are never shown. Turning sharing off works at once, for past visits too. Bills are a summary of visits, not a VAT invoice, and no money is taken in the app: the office marks a bill as paid once its last day has passed. A visit is only ever on one bill, even if how often they pay changes. To show it to someone, use **You → Organisation demo** (made-up people, nothing saved). Needs `supabase/migrations/0016_organisations.sql`. Rules in `src/lib/app/orgs.ts`, sums in `org-report.ts`, PDFs in `org-pdf.ts`.
- **Telling organisations:** in an organisation's settings, the office can have its people told when last month's report is ready (on the 1st) and when a bill is ready (2 days after its last day). The message only holds a link, because reports can name people. A bill with a visit that has no price or was never closed is held back, and the office is told once. Both are off to begin with.
- **Overdue visits:** every 5 minutes the app looks for visitors who are 15 minutes late to arrive, or who haven't finished 20 minutes after the visit should have ended. The office is alerted by phone and email, and the visitor is asked if they're okay. Families aren't told. The timer is in the database, because Vercel's own may only run once a day: run `supabase/migrations/0014_follow_ups.sql`, then open the app once as the office on the live site, which gives the timer its address and key. If it ever stops, the office home screen says so. To check it, look at `watch_ran` in `app_config`.
- **Visits with no visitor:** the same timer warns the office about a visit that nobody has: a day before, 3 hours before (the evening before for an early visit), and when it was due to start. All three are lines in one follow-up, which closes itself once someone is given the visit, or it is moved or cancelled. Unpaid bookings are left out. Needs `supabase/migrations/0018_open_visits_and_kept_worries.sql`, which must be run before this version goes live. Steps are `EMPTY` in `src/lib/app/followups.ts`.
- **Closing a visit:** once a visit should have ended, the office can close it from its page: it went ahead, nobody answered, or nobody went. Today shows the ones still open. A visitor who forgot can still finish on a later day; the visit then counts as its planned length.
- **Office phone and text alerts:** under **You**, the office adds the number behind the visitors' **Call the office** button, which also shows on the no-signal page of a visitor's phone, and up to two numbers for urgent alerts by text. Texts go through Twilio and are off until `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` are set in Vercel. At most 60 are sent a day (`src/lib/sms.ts`).
- **Running late:** on the day, a visitor taps **I'm running late**, picks a new arrival time and a reason. The office gets the reason by phone and email and sees it on Today; the family only gets the new time. The "nobody has arrived" alert then waits until 15 minutes after the new time. Reasons are `delayReasons` in `src/lib/app/words.ts`. Needs `supabase/migrations/0017_running_late_and_notes.sql`.
- **Notes after a visit:** for 7 days after finishing, a visitor can add a note for the family or only for the office, and can say they're worried, which starts a follow-up. A note for the family is checked by the office like the update (or goes straight to them if checking is switched off and the update is already shared). The office can share it, change the words first (the visitor's own are kept), or keep it for the office. Needs the same migration. Rules in `src/lib/app/visit-notes.ts`.
- **Follow-ups:** each concern, unanswered door, call for help and overdue visit stays on the office's list (Today → **Follow-ups**, and on the visit) until someone says what was done. The history only grows and shows who did what. If nobody takes one within 15 minutes, the office is reminded once. Overdue ones close by themselves when the visitor arrives or finishes. Rules in `src/lib/app/followups.ts`.
- **Updates:** the office checks each visit update before the family reads it. This can be switched off in the app (office login → You). If the office changes the words, the visitor's own version is kept for the office to read. Private notes and concerns are never sent to families.
- **Payments:** one-off visits and plans go through the same Stripe checkout and webhook as the website.
- **Opening screen:** the moving logo shows for about 2 seconds each time the app is opened (`src/components/app/Splash.tsx`, timing in `connect.css`, `.cx-splash`). A tap skips it, and links from emails opened in a browser don't show it. New iPhone sizes need a plain navy picture in `public/connect-app/launch` and a line in `src/app/connect/layout.tsx`.
- **Phone numbers:** every phone box is `src/components/app/PhoneBox.tsx`, the website's box with the countries in a panel. The server checks again with `readPhone` (`src/lib/validation.ts`). A number saved before this check can stay while other details change, with a warning on the summary.
- **Glass on the bottom menu:** holding the menu (about a fifth of a second) lifts a piece of glass that follows the finger and opens the item it is let go on; a tap sends it across by itself. At rest there is only the plain pill. `src/components/app/glass.ts` draws the menu into a small WebGL canvas and bends that, because iPhones don't let a page bend what is behind an element. Phones without WebGL, and people who asked for less movement, get the pill following the finger instead. It redraws icons, words and badges from the page, so new menu items need nothing extra.
- **Dark mode:** follows the phone's own setting, or people choose Light or Dark under **You → Dark mode** (remembered on that phone). `src/components/app/Theme.tsx` sets `data-theme` on `<html>`; the website never has it. In app screens use the colours named by job (`text-fg`, `bg-card`, `bg-pick`, `text-accent`, `bg-warn` and so on, listed in `globals.css`), not `text-navy-900` or `bg-white`, so new parts work in both. Their dark values are at the end of `connect.css`. Words on lime stay navy.
- **Simple effects:** older phones get the app without blur, glass or liquid edges (`Effects.tsx` puts `data-lite` on `<html>`; the rules are at the end of `connect.css`). It switches on by itself for phones whose browser no longer updates, that have very little memory, or that scroll the app slowly three times in a row, and people can choose under **You → Simple effects**. Anything new that blurs or moves for ever needs a line there. The app also gives stronger words and edges to anyone whose phone asks for more contrast.
- **App pictures on the website:** the phones on the homepage and `/technology` show real app screens from `public/connect-app/screens`, one per language, taken from the made-up demo people. Retake them when the app's look changes; the English ones are also used when the app is installed. A picture chosen in the CMS (Our technology → Phone mockups) replaces them in every language.
- **Installing:** the website's `/technology` page has the install button, pop-up and steps (CMS → Our technology → Install the app). iPhones only allow notifications once the app is on the Home Screen (iOS 16.4 or newer).
- **Swiping:** rows slide to the left (right in Arabic) to uncover round buttons, and pulling a row all the way does the same as tapping the one at the edge. Notifications: archive or delete. Visits that haven't started, for whoever may change them: change the time or cancel, each opening its usual panel. Chats: mark as read or unread. Pressing and holding a visit or chat gives a quick look instead. To add swiping to another list, use `SwipeRow` with its `actions`, inside a `SwipeGroup` (`src/components/app/SwipeRow.tsx`). Anything that can't be undone and matters should open a panel first.
- **Sliding to start and finish:** visitors slide a handle across for **I've arrived** and **Finish visit**, so neither happens by accident (`SlideButton.tsx`). The words under it do the same with a tap, and a keyboard or screen reader presses the handle like a button. Use it only for steps that shouldn't happen by accident.
- **Live visit card:** the card on a family's home screen follows a visit from setting off to two hours after it finishes. The ring (`LiveRing.tsx`) measures the way there, then the visit; `ringOf` in `visits.ts` says from when to when.
- **One-tap thank you:** families tap a heart on a shared update, once per person and visit, and the visitor is told (`ThankYou.tsx`, rules in `src/lib/app/thanks.ts`). Needs `supabase/migrations/0019_thank_you.sql`; until then the heart isn't shown.
- **Press and hold:** holding a visit or a chat shows a quick look with shortcuts (`Peek.tsx`). Holding a chat doesn't mark it as read. To add it elsewhere, use `useHold` and `Peek`, or `onHold` on a `SwipeRow`. Every shortcut must also exist on the page itself.
- **Cards that open into the page:** use `VisitCard` or `VisitRow` (`VisitCard.tsx`) for anything that opens a visit. The card grows into the page, and the page's back button returns to the same card and place in the list. `opening.ts` draws a layer on top while the next page loads, because iPhones before iOS 18 can't do this by themselves. It does nothing on the office's computer layout, or for people who asked for less movement.
- **Pulling down for news:** `PullDown.tsx`, in the app's frame, so every screen has it except chats and booking. Screens also refresh by themselves (`Live` in `client.tsx`).
- **Maps:** a visit's page shows where the person lives until the visit is over, and the office's Today shows the day's visits as faces (`MapView.tsx`). Our own server draws the streets in the app's colours, light and dark (`src/lib/app/map-tiles.ts`), from OpenFreeMap: free, no key, but with no promise that it is always up, so the address is always beside the map in words. To use another map company, change `load` in that file. Only our server asks it for streets, never someone's phone. The names in the corner of the map are part of the map makers' terms, so keep them. A pin shows the middle of the postcode, not the front door. Available visits have no map on purpose, because visitors may only know the town. Nobody's live location is followed: a web app can't do that once the phone is locked.
- **Small animations:** each plays once and then stays still, and none play for people who asked their phone for less movement. Their styles are together in `connect.css` under "small animations"; a new one must be added to the reduced-motion list at the end of that part. `useOnce` (`once.ts`) stops one playing again each time a screen is opened.
  - `DoneMark`: the logo's tick draws itself and the halo glows, for a booking made or a visit finished. `toast(words, "done")` shows it in a message at the top. With `added`, the calendar in the menu bounces too.
  - `Roll`: digits roll when a number changes. Give it an `id` to remember the number between screens.
  - `Bell` swings for a new notification, and `Sky` shows the sun or the moon beside the greeting (`dayPart` in `time.ts`).
  - `EmptyArt`: the drawings on empty screens, chosen by the icon given to `Empty`. An icon without a drawing gets the halo over it.
  - `.cx-soft`: a shape with a shine passing over it while a screen loads. This is the only one that repeats.
- **Read ticks in chats:** one tick means sent, two lime ticks mean read by someone on the other side. For a family that is the visitor or the office, never another relative.
- **Phone features:** each one is in a single place, so a store version of the app can swap in the phone's own: buzzing in `buzz.ts`, notifications in `PushToggle.tsx` and `notify.ts`, location in `StaffVisit.tsx`.
- **Notifications:** one counts as read once it's opened, or with **Mark all as read**. Archiving needs `supabase/migrations/0015_archive_notifications.sql`; until it has been run, swiping only offers Delete.
- **Removing a person:** swipe them to the left on "Who is the visit for?" (or press and hold) to uncover a bin button, or all the way, which does the same as tapping it (`src/components/app/SwipeRow.tsx`), or use the button on their page. It is refused while they have visits booked, calls off a plan nobody has paid for yet, and warns when a paid plan keeps charging. They are hidden (`archived`), not deleted (`src/components/app/RemovePerson.tsx`, `archivePerson` in `actions.ts`).
- **Try it without a database:** run `npm run dev`, open `/connect` and use the Family, Visitor, Office and Organisation buttons. The people are made up. Family and Visitor need a phone, or your browser's phone view (F12, then the phone icon, then reload). These buttons never appear on Vercel.
- **Where things are:** screens in `src/app/connect/`, parts in `src/components/app/`, rules and permissions in `src/lib/app/`. The app speaks the website's seven languages (see [Languages](#languages)); the office's screens are in English.

## Safety features

- **Payments:** failed renewals, refunds, abandoned checkouts and cancellations update /admin → Payments and email the bookings team. Customers get a billing link (update card, invoices, cancel) by email and at **/billing**.
- **Founding places** are claimed one at a time in the database and held for 35 minutes while the customer pays, so the last place can't be sold twice.
- **Roles:** only owners can change prices, send payment links, manage logins and use Privacy & backups.
- **My signature:** each login has its own email signature page (name, job title, address, phone), with a preview and a copy button for Gmail. Needs migration `supabase/migrations/0009_signatures.sql`. The animated logo is `public/brand/ac-signature-logo-v2.gif`. Keep it and the older `ac-signature-logo.gif`, because pasted signatures and sent emails load them from the site; if the picture changes, use a new file name.
- **Moving nav bar logo:** `src/components/AnimatedLogo.tsx` draws the built-in logo as shapes, so the checkmark and halo can move (timing in `globals.css`, `.ac-logo`). If a different logo is uploaded in the CMS, the nav bar shows that picture without movement.
- **Two-step login:** each person can turn it on under My account. Once a named owner uses it, the shared master password stops working (set `ADMIN_ALLOW_MASTER=1` to get back in if needed).
- **New sign-in emails:** when a login is used on a new device, or its password or two-step login changes, that person gets an email. For the master password it goes to the error alerts address. Changing a password signs out every other device.
- **Guessing limits:** 20 wrong passwords for one login in 15 minutes pauses it for new devices. A device that has signed in before can still get in.
- **Scam checks** (`src/lib/scam.ts`): requests that look like a scam or spam show "Check first" in /admin → Requests and in the "Customer details" file name. Nothing is blocked, and welfare requests are never flagged.
- **Automatic emails can't carry a scammer's words:** the greeting uses the typed name only when it looks like a name, and one address gets at most 3 form confirmations an hour.
- **Stay safe page** (/stay-safe): tells families how to spot a fake AngelCheck. Edit it in /admin → Website content.
- **Privacy & backups** (owners): find, download or erase a person's data, including people who only used the app. Someone with visits still booked can't be erased until those are cancelled or given to someone else. Worries about the people a client added are kept, with only a name, unless you tick to delete them too; download a full backup; see the activity log.
- **Weekly encrypted backup:** `.github/workflows/backup.yml`. Add the GitHub secrets `SUPABASE_DB_URL` (Supabase → Connect → Session pooler string) and `BACKUP_PASSPHRASE`.
- **Team signature:** automatic form confirmations end with a team signature showing the address that form sends from. Turn it off or change its wording in /admin → Site settings → Emails.
- **Form alerts** hold only the customer's own message, because replying quotes the email back to them. Their phone, area and other answers are in the attached "Customer details" file, which replies leave out, and in /admin → Requests.
- **Error alerts:** server errors on the live site email the team (Settings → Emails → error alerts address; needs Resend).
- **Postcode lookup (free, on by default):** the booking form suggests postcodes as you type and fills the town and county, using the free postcodes.io service (no key). The customer types the house number and street. The app's postcode boxes do the same (`PostcodeBox.tsx`).
- **Full address search (optional, paid):** set `IDEAL_POSTCODES_API_KEY` (ideal-postcodes.co.uk) to search whole addresses instead. Off unless the key is set.
- **Uptime:** point a monitor such as UptimeRobot at `https://YOUR-DOMAIN/api/health`.
- **Security headers** (CSP, HSTS, no framing) are set in `next.config.ts`. Add any new outside service there.

## Where to edit things

Day to day, use `/admin`. In code, the starting content lives here:

- Original website copy: `src/lib/cms/defaults.ts` (built from `src/lib/content.ts`, `src/lib/legal.ts` and `src/lib/coverage.ts`). Anything edited in the admin is saved on top of these defaults.
- Default prices: `src/lib/pricing.ts`
- Admin editor labels and help: `src/lib/cms/schema.ts`
- Icons: `src/components/Icon.tsx` (a custom set drawn for AngelCheck, not from an icon library)
- Photos: `public/images` (AngelCheck photography plus four stock photos listed in `CREDITS.md`). `src/lib/photo-focus.ts` lists them and says where to crop each one

## Languages

The flag menu at the top offers English, French, Spanish, German, Portuguese, Arabic (right to left) and Chinese. English keeps the short addresses (`/about`); the others have their own (`/fr/about`). A visitor's choice is remembered for a year in the `ac_lang` cookie.

- Public pages live in `src/app/[lang]/`. The admin, emails and API stay in English, and form answers reach the team in English.
- Translations are in `src/lib/i18n/<code>.json`, keyed by the exact English text: `content` for text from the CMS defaults, `ui` for text in the code (`t("…")`).
- Text with no translation shows in English. So when English text changes, in the CMS or in `defaults.ts`, add the new wording and its translations to each file.
- **The app's words** (`/connect`) are in `src/lib/i18n/app/*.json`, with the English words as the key. Write new app words as `t("…")`, or `say("…")` where the words are kept and translated later, then add them to all six files. `npm run check:words` fails if any are missing, and `npm run check:words -- --list` shows which.
- **Which language the app uses:** the one the person picked (on the sign-in screen or under You), otherwise the phone's own language, otherwise English. Notifications and emails use the language of the person receiving them. Office screens, office alerts, and the messages and notes people type are never translated.
- The app's "You're offline" page (`src/app/connect/offline`) carries every language inside it, because a phone with no signal can't fetch one. If you change it, raise the cache name in the app's service worker.
- To add a language: add it to `src/lib/i18n/config.ts` and `dictionaries.ts`, then create its JSON file.
- Legal pages stay in English, with a translated note that says so.

## Before go-live (from the brief)

Confirm the company name and number, phone, office and hours, domain and email addresses, VAT, cancellation and refund terms, real coverage, social links, and the legal page wording.

## Automations

Admin → **Automations** has a switch for each job, the last reports to download or email, and a list of what was done lately.

- **Replies to emails:** someone who writes to an inbox in Resend (see `RESEND_WEBHOOK_SECRET`) gets a reply once the team has been alerted. Wording and the helpful answers are under **Website content → Site settings → Automatic replies to emails**. At most one a day to each person and 25 a day in all, to stay inside Resend's free limit. Machines, spam, fake senders, possible scams and replies to the team are left alone: the rules are `noAutoReply` in `src/lib/email.ts`.
- **Weekly and monthly reports** go to the "Online booking" addresses soon after 8 in the morning UK time, on Mondays and on the 1st. Totals only, never names. Numbers are in `src/lib/app/office-report.ts`.
- **Website requests** still marked as new after a day are listed in the team's daily summary, for up to two weeks. After 2 days the office gets a pop-up, and after 4 and 7 days an email too.
- **Visits that nobody has:** an hour after booking, up to three visitors who are free and live within 15 miles are asked if they can go (someone the family asked for is asked first, by themselves). Everyone who's free is asked once it's less than 2 days away. They answer by offering, and the office decides. The office sees the distance beside each name, worked out from the visitor's postcode by postcodes.io.
- **DBS and training:** reminders 8, 4 and 1 weeks before a check is due again, on the day, then monthly. How many years that is can be changed on the page. It never stops anyone's visits.
- **Visitor hours:** Admin → **Visitor hours** adds up finished visits, time there and estimated miles by month, with spreadsheets to download. The office is told on the 1st. No pay amounts.
- **Follow-up messages:** the day after a first visit, whoever booked it is asked how it went, unless a worry was raised. An unpaid booking gets one reminder, from 3 hours later.
- **Clearing out old records:** off until an owner chooses a period on the page. Then each night `/api/cron/daily` deletes old visit notes, photos and messages for good. The rules for what always stays are in `src/lib/app/clear-out.ts`.

The jobs are in `src/lib/automations.ts` and `src/lib/app/jobs.ts`. They run on the database's 5-minute timer (migration 0014), and again with the afternoon reminders in case that has stopped. Each finished job leaves a mark in `app_config` (`auto:…`), so nothing is sent twice. No migration is needed.

## Client feedback markers

Admin → **Client feedback** creates a share link per reviewer (`https://<site>/?review=<token>`).
The reviewer browses the site, presses **+ Add note** and clicks any spot to pin a numbered note.
Every note is listed in Admin → Client feedback: **Show on page** opens the page scrolled to the pin,
where you can reply, mark it done or delete it. Switch a link off when the review is over.
Signed-in admins can add notes themselves by adding `?feedback` to any page address.
Needs migration `supabase/migrations/0007_feedback.sql`.
