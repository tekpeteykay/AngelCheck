// Draft legal pages. These must be replaced with client-approved text before
// going live (see brief: "Legal pages require client-approved text").

export type LegalPage = { slug: string; title: string; intro: string; sections: { h: string; p: string }[] };

export const legalPages: LegalPage[] = [
  {
    slug: "privacy-policy",
    title: "Privacy Policy",
    intro: "This notice explains how AngelCheck collects, uses and protects personal information when you use our website and services.",
    sections: [
      { h: "What we collect", p: "Through our website we collect the details you choose to give us, such as your name, email address, telephone number, country, service area (town or postcode district) and a brief message. We deliberately do not ask for medical or other sensitive information in public forms." },
      { h: "How we use it", p: "We use your information to respond to your enquiry, assess suitability, screen welfare check requests, arrange services you ask for and manage payments. We only send marketing if you separately opt in." },
      { h: "Sharing and authorised updates", p: "Visit updates are shared only with authorised individuals, according to agreed permissions and lawful sharing arrangements. Payment does not automatically confer access to private records." },
      { h: "If you join as a visitor", p: "We ask for your name, date of birth, address, a photo of your ID, how you will show your right to work, whether you have a DBS certificate, and two referees. We use these only to check that you can safely visit people, and only our office team can see them. We delete the ID photo, any share code and your referees’ contact details from the app once you are approved, and everything you sent if you do not go ahead. We keep a record of which checks were done, when and by whom. The law asks us to keep a copy of your right to work check while you work with us and for two years after." },
      { h: "Payments", p: "Card and subscription payments are processed securely by Stripe. AngelCheck does not store full card details." },
      { h: "Your rights", p: "You can ask to access, correct or delete your information, or object to its use, by emailing hello@angelcheck.org." },
    ],
  },
  {
    slug: "cookie-policy",
    title: "Cookie Policy",
    intro: "We use a small number of cookies to make this website work and, with your permission, to understand how it is used.",
    sections: [
      { h: "Essential cookies", p: "These are needed for the website to function, for example remembering your cookie choices and keeping the admin area secure. They cannot be switched off." },
      { h: "Unfinished forms", p: "If you start a booking, enquiry or welfare check form, your answers are saved on your own device so you can carry on later. We don’t receive them until you send the form. They are removed once you send it or choose “Start again”, and expire after 7 days (1 day for welfare checks)." },
      { h: "Analytics cookies", p: "If you agree, we use Google Analytics 4 to understand which pages are helpful. These are off unless you accept them." },
      { h: "Changing your mind", p: "You can change your choices at any time using the “Cookie settings” button in the website footer." },
    ],
  },
  {
    slug: "terms-and-conditions",
    title: "Terms & Conditions",
    intro: "These terms will govern the use of AngelCheck services once approved for publication.",
    sections: [
      { h: "Our services", p: "AngelCheck provides non-medical wellbeing visits, companionship, practical independent living support, assessed welfare checks and family reassurance. Phase 1 excludes regulated personal care, medication administration and clinical treatment." },
      { h: "Suitability and acceptance", p: "All services are subject to suitability assessment, availability in your area and agreement with the adult receiving support. We do not take payment for unscreened requests." },
      { h: "Billing", p: "Subscription plans are billed every four weeks (13 billing periods per year). Introductory rates apply for the stated period, after which the standard rate applies." },
      { h: "Not an emergency service", p: "AngelCheck is not an emergency response service. If someone may be in immediate danger, call 999." },
    ],
  },
  {
    slug: "safeguarding-statement",
    title: "Safeguarding Statement",
    intro: "Safeguarding and risk assessment are at the heart of AngelCheck’s operations.",
    sections: [
      { h: "Our commitment", p: "We are committed to protecting adults from abuse and neglect, respecting their dignity, choices and independence." },
      { h: "Our people", p: "Visitors complete applicable vetting, including the level of DBS check each role is legally eligible for, training and competency sign-off before lone deployment." },
      { h: "Raising concerns", p: "Where a visitor identifies a serious concern, they follow our safeguarding and escalation procedures, including appropriate emergency or professional referrals." },
    ],
  },
  {
    slug: "complaints-procedure",
    title: "Complaints Procedure",
    intro: "We want to hear when something has not gone as it should, so we can put it right.",
    sections: [
      { h: "How to complain", p: "Email hello@angelcheck.org with your name, contact details and what happened. We will acknowledge your complaint and explain the next steps." },
      { h: "How we respond", p: "We will investigate fairly, keep you informed and explain the outcome and any action we are taking." },
    ],
  },
  {
    slug: "accessibility-statement",
    title: "Accessibility Statement",
    intro: "We want everyone to be able to use the AngelCheck website.",
    sections: [
      { h: "What we do", p: "The site is designed mobile-first with readable type, strong colour contrast, visible focus states, keyboard navigation, descriptive image text and reduced-motion support." },
      { h: "Feedback", p: "If you find any part of the site difficult to use, please email hello@angelcheck.org and tell us how we can help." },
    ],
  },
  {
    slug: "cancellation-policy",
    title: "Cancellation Policy",
    intro: "You can cancel your subscription according to our agreed terms and your statutory consumer cancellation rights.",
    sections: [
      { h: "Cancelling a subscription", p: "Contact us to cancel. Your plan will stop renewing at the end of the current four-week billing period unless otherwise agreed." },
      { h: "Cancelling a visit", p: "Notice periods and any charges for late cancellation or unsuccessful visits will be confirmed before booking." },
      { h: "Refunds", p: "Refund arrangements will be confirmed in the approved terms." },
    ],
  },
];
