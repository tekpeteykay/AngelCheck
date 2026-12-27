// Labels and help for the content editor. Pure data: safe on server and client.

export type PageInfo = { id: string; label: string; path: string; group: "Site-wide" | "Pages" | "Booking & payment" | "Other"; blurb: string };

export const pages: PageInfo[] = [
  { id: "settings", label: "Site settings", path: "/", group: "Site-wide", blurb: "Brand, SEO, contact details, social links, menu, footer, coverage areas, cookie banner." },
  { id: "shared", label: "Shared content", path: "/services", group: "Site-wide", blurb: "Services, steps, FAQs, audiences, trust commitments and values used on several pages." },
  { id: "home", label: "Home", path: "/", group: "Pages", blurb: "Hero slideshow, cards, story, services, plans and every home section." },
  { id: "about", label: "About us", path: "/about", group: "Pages", blurb: "Story, vision, mission and values." },
  { id: "howItWorks", label: "How it works", path: "/how-it-works", group: "Pages", blurb: "Steps, before the first visit and emergency note." },
  { id: "services", label: "Services list", path: "/services", group: "Pages", blurb: "The services overview page." },
  { id: "serviceDetail", label: "Service detail pages", path: "/services/companionship", group: "Pages", blurb: "Shared layout text for each individual service page." },
  { id: "welfare", label: "Welfare checks", path: "/welfare-checks", group: "Pages", blurb: "When to use, what happens, prices and request form." },
  { id: "international", label: "International families", path: "/international-families", group: "Pages", blurb: "Overseas families page." },
  { id: "organisations", label: "Organisations", path: "/organisations", group: "Pages", blurb: "Partners and partnership form." },
  { id: "careers", label: "Careers", path: "/careers", group: "Pages", blurb: "What we offer, who we seek and how to apply." },
  { id: "trust", label: "Trust & safeguarding", path: "/trust-and-safeguarding", group: "Pages", blurb: "Commitments, our people and verification." },
  { id: "technology", label: "Our technology", path: "/technology", group: "Pages", blurb: "Apps, phone mockups, privacy and Connect." },
  { id: "plans", label: "Plans & pricing", path: "/plans", group: "Pages", blurb: "Text around the price cards. Prices themselves are under Plans & prices." },
  { id: "faqs", label: "FAQs page", path: "/faqs", group: "Pages", blurb: "Page text. The questions are in Shared content → FAQs." },
  { id: "staySafe", label: "Stay safe from scams", path: "/stay-safe", group: "Pages", blurb: "How to know it’s really AngelCheck, what you never ask for, and where to report a scam." },
  { id: "contact", label: "Contact", path: "/contact", group: "Pages", blurb: "Contact details, pathways and form." },
  { id: "arrange", label: "Arrange a visit", path: "/arrange-a-visit", group: "Pages", blurb: "Enquiry page text." },
  { id: "forms", label: "Forms", path: "/arrange-a-visit", group: "Site-wide", blurb: "Every form label, dropdown choice, button and thank-you message." },
  { id: "book", label: "Book & pay online", path: "/book", group: "Booking & payment", blurb: "Every step, label and button in the booking flow." },
  { id: "checkout", label: "Checkout", path: "/checkout/success", group: "Booking & payment", blurb: "Payment link page and the thank-you page." },
  { id: "legal", label: "Legal pages", path: "/legal/privacy-policy", group: "Other", blurb: "Privacy, cookies, terms and every legal page." },
  { id: "notFound", label: "Page not found & error page", path: "/this-page-does-not-exist", group: "Other", blurb: "The 404 page and the page shown if something breaks." },
];

export const pageById = Object.fromEntries(pages.map((p) => [p.id, p]));

const sectionNames: Record<string, string> = {
  meta: "Search engine title, description & share image",
  hero: "Top banner (hero)",
  brand: "Brand name & taglines",
  seo: "SEO & sharing",
  contact: "Contact details",
  social: "Social media links",
  header: "Menu & header",
  footer: "Footer",
  emergency: "Emergency notice",
  scope: "Scope note",
  coverage: "Coverage areas & postcode checker",
  cookies: "Cookie banner",
  emails: "Emails (alerts & confirmations)",
  autoReply: "Automatic replies to emails",
  services: "Services",
  steps: "How it works steps",
  faqs: "FAQs",
  audiences: "Who we help",
  trustCommitments: "Trust commitments",
  training: "Training list",
  values: "Values",
  cards: "Three cards under the hero",
  story: "Story / why AngelCheck",
  howItWorks: "How it works",
  plans: "Plans",
  welfare: "Welfare checks",
  international: "International families",
  technology: "Technology",
  trust: "Trust & safeguarding",
  closing: "Closing call to action",
  vision: "Vision",
  mission: "Mission",
  beforeVisit: "Before the first visit",
  commitments: "Commitments",
  people: "Our people",
  verified: "Verified visits",
  intro: "Introduction",
  phones: "Phone mockups",
  install: "Install the app",
  apps: "The apps",
  privacy: "Privacy",
  connect: "AngelCheck Connect",
  list: "Services list",
  includes: "What's included",
  visits: "Visits",
  others: "Other services",
  when: "When to request",
  during: "During the check",
  prices: "Prices",
  request: "Request form",
  help: "How we help",
  register: "Register interest",
  partners: "Partners",
  partner: "Become a partner",
  offer: "What we offer",
  seek: "Who we're looking for",
  apply: "Apply",
  details: "Contact details",
  pathways: "Pathways",
  form: "Form",
  aside: "Side panel",
  features: "Plan features",
  founding: "Founding offer",
  oneOff: "One-off services",
  smallPrint: "Small print",
  flow: "Booking steps",
  page: "Page",
  success: "Thank-you page",
  banner: "Draft banner",
  options: "Dropdown & choice lists",
  common: "Shared form labels & messages",
  thanks: "Thank-you messages",
  ask: "Questions asked one at a time (booking, enquiry and welfare forms)",
  enquiry: "Enquiry form (Arrange a visit, Contact)",
  partnership: "Partnership form",
  careers: "Careers application form",
  interest: "Register interest form",
  pages: "Legal pages",
  film: "Promotional film",
  whatWeDontDo: "What we don’t do",
  billing: "Billing page (/billing)",
  genuine: "How to know it’s us",
  never: "What we never ask for",
  unsure: "If something feels wrong",
  report: "Where to report a scam",
};

export function sectionLabel(page: string, section: string) {
  if (page === "home" && section === "faqs") return "FAQs preview";
  if (page === "home" && section === "services") return "Services preview";
  if (page === "plans" && section === "cards") return "Price card labels";
  if (page === "plans" && section === "international") return "International plans";
  if (page === "checkout" && section === "page") return "Payment link page";
  if (page === "notFound" && section === "page") return "Page not found (404)";
  if (page === "notFound" && section === "error") return "Error page (when something breaks)";
  if (page === "forms" && section === "welfare") return "Welfare check request form";
  if (page === "settings" && section === "privacy") return "Privacy & data retention";
  return sectionNames[section] ?? humanize(section);
}

const fieldNames: Record<string, string> = {
  logoForEmails: "Logo at the top of emails (leave empty to use the site logo; use a PNG)",
  line1: "Headline, first line",
  line2: "Headline, second line",
  primary: "Main button",
  secondary: "Second button",
  button: "Button",
  text: "Text",
  href: "Link",
  tag: "Small label above title",
  title: "Title",
  lead: "Intro text",
  paragraphs: "Paragraphs",
  imageAlt: "Description of the picture or video (for screen readers)",
  image: "Picture or video",
  familyImage: "Family app screenshot (leave empty to use the drawn phone below)",
  staffImage: "Second screenshot (leave empty to use the drawn phone below)",
  openButton: "Button once the app is installed",
  later: "Button to close the pop-up",
  androidTitle: "Android: title",
  androidSteps: "Android: steps",
  iphoneTitle: "iPhone: title",
  iphoneSteps: "iPhone: steps",
  computer: "Words beside the code for people on a computer",
  cardImage: "Picture for the card grids (leave empty to use the main one)",
  cardImageAlt: "Description of the card grid picture (for screen readers)",
  slideSeconds: "Seconds per slide",
  slides: "Slides",
  caption: "Caption",
  label: "Label",
  icon: "Icon",
  desc: "Description",
  items: "Items",
  points: "Bullet points",
  value: "Value",
  note: "Note",
  name: "Name",
  slug: "Web address (fixed)",
  heading: "Heading",
  sections: "Sections",
  q: "Question",
  a: "Answer",
  question: "Question",
  answer: "Answer",
  email: "Email",
  tel: "Phone",
  districts: "Postcode districts and towns (comma separated)",
  highlight: "Highlight this menu item",
  network: "Network",
  alerts: "Send alerts to",
  senders: "Send a form’s emails from its own address (forms not listed use the main address)",
  senderForm: "Form",
  from: "Send from (must end the same as your main address, e.g. @angelcheck.org)",
  form: "Form",
  to: "Email address",
  sendConfirmation: "Email customers a confirmation",
  teamSignature: "Add the team signature with the animated logo to form confirmations",
  teamSignatureName: "Team signature: name (the sign-off’s last line is left out when it says the same)",
  teamSignatureLine: "Team signature: line under the name (leave empty to remove it)",
  checkEmail: "Small “check your email” note (on screen only, under every message; leave empty to remove it)",
  url: "Address (https://…, mailto: or tel:)",
  style: "Card style",
  showFoundingPlaces: "Show founding places left",
  columns: "Columns",
  links: "Links",
  contactLines: "Extra contact lines",
  mobileLinks: "Extra links in the phone menu",
  mobileButtons: "Extra buttons in the phone menu",
  familyCards: "Family app cards",
  siteTitle: "Home page browser title",
  titleSuffix: "Added after every page title",
  description: "Description",
  keywords: "Keywords (comma separated)",
  shareImage: "Image when shared on social media (leave empty to use the site-wide one)",
  close: "Closing line",
  closeLabel: "Small label above the closing line",
  strap: "Strapline",
  stats: "Numbers",
  count: "How many to show",
  placesText: "Founding places text ({remaining} and {limit} are filled in)",
  coveredTitle: "Covered title ({district} and {area} are filled in)",
  notCoveredTitle: "Not covered title ({district} is filled in)",
  googleVerification: "Google Search Console code (the content=\"…\" part of the HTML tag)",
  video: "Film (MP4, landscape)",
  postcodeHint: "Postcode box: hint (free postcode lookup)",
  postcodeNotFound: "Postcode box: when the postcode doesn’t exist",
  countyLabel: "County box label",
  addressSearchLabel: "Address search (paid, needs key): label",
  addressSearchPlaceholder: "Address search: text inside the box",
  addressSearchHint: "Address search: hint under the box",
  addressSearching: "Address search: while searching",
  addressNoResults: "Address search: no results",
  addressManual: "Address search: “enter manually” link",
  addressSearchAgain: "Address search: “search again” link",
  addressUnavailable: "Address search: when the search isn’t working",
  addressRequired: "Address search: message when no address was chosen",
  paidSubject: "Payment confirmed: subject",
  paidText: "Payment confirmed: message ({plan} is filled in)",
  billingButton: "Billing page button",
  billingNote: "Billing page note",
  failedSubject: "Payment failed: subject",
  failedText: "Payment failed: message ({plan} is filled in)",
  linksSubject: "Billing links email: subject",
  linksText: "Billing links email: message",
  alertSubject: "Form alert subject. Customers see it if you reply ({name}, {form} and {ref} are filled in)",
  teamPaymentSubject: "Team payment alert subject ({event} and {name} are filled in)",
  errorAlertsTo: "Send website error alerts to (email, leave empty to use the “All forms” address)",
  words: "Words to look for in the email (separate them with commas)",
  topics: "Helpful answers, added when an email mentions one of their words (two at most, the first ones listed win)",
  retentionMonths: "Delete closed and declined requests after this many months (0 = never)",
  noBilling: "Message when there is no billing page yet",
  videoMobile: "Phone version of the film (MP4, portrait, optional)",
  poster: "Cover picture shown before the film plays",
  captions: "Captions file (.vtt)",
  playLabel: "Play button label (for screen readers)",
  pauseLabel: "Pause button label (for screen readers)",
};

export function fieldLabel(key: string) {
  return fieldNames[key] ?? humanize(key);
}

export function humanize(key: string) {
  if (/^\d+$/.test(key)) return `Item ${Number(key) + 1}`;
  const s = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export type FieldKind = "text" | "textarea" | "image" | "video" | "captions" | "link" | "icon" | "number" | "boolean" | "readonly" | "choice";

/** Fields picked from a fixed set of choices. */
export const choices: Record<string, string[]> = {
  network: ["Facebook", "Instagram", "LinkedIn", "YouTube", "TikTok", "X", "WhatsApp", "Threads", "Pinterest", "Email", "Phone", "Website"],
  style: ["White", "Lime (heart photo)"],
  form: ["All forms", "Enquiry", "Online booking", "Welfare check", "Partnership", "Careers", "Coverage interest", "Connect interest", "Emails to your inbox"],
  senderForm: ["Enquiry", "Welfare check", "Partnership", "Careers", "Coverage interest", "Connect interest"],
};

const LONG_KEYS = /^(text|copy|lead|paragraphs|desc|description|intro|answer|a|close|full|short|note|body|summary|message|mobileNote|emergency|companyDetails|keywords|caption|smallPrint|belief)$/i;

/** Decide which control edits a value, from its key and its default. */
export function fieldKind(key: string, def: unknown): FieldKind {
  if (typeof def === "boolean") return "boolean";
  if (typeof def === "number") return "number";
  if (key === "slug") return "readonly";
  if (key === "icon") return "icon";
  if (choices[key]) return "choice";
  const v = typeof def === "string" ? def : "";
  if (/^video\w*$/.test(key)) return "video";
  if (key === "captions") return "captions";
  if (/^(image|cardImage|familyImage|staffImage|photo|poster|shareImage|logo\w*)$/i.test(key) || /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(v)) return "image";
  if (/^(href|link|url)$/i.test(key)) return "link";
  if (v.length > 70 || v.includes("\n") || (LONG_KEYS.test(key) && (v.length > 40 || v === ""))) return "textarea";
  return "text";
}

/** Picture fields that must stay a still image (logos, share pictures, film covers). Every other picture spot also takes a GIF or video. */
export function imageOnly(key: string) {
  return /^(shareImage|familyImage|staffImage|poster|logo\w*|favicon|icon\w*)$/i.test(key);
}

/** Short label for a list item card, taken from its first text-like field. */
export function itemTitle(item: unknown, index: number) {
  if (typeof item === "string") return item || `Item ${index + 1}`;
  if (item && typeof item === "object") {
    const o = item as Record<string, unknown>;
    for (const k of ["title", "label", "name", "words", "network", "q", "question", "heading", "text", "value", "caption", "email", "url"]) {
      if (typeof o[k] === "string" && o[k]) return String(o[k]).replace(/\*\*|\[|\]\([^)]*\)/g, "").slice(0, 80);
    }
  }
  return `Item ${index + 1}`;
}

/** Website pages offered in link fields. */
export const sitePaths = [
  "/", "/about", "/how-it-works", "/services", "/services/regular-wellbeing-visits", "/services/companionship",
  "/services/independent-living", "/welfare-checks", "/welfare-checks#request", "/international-families", "/organisations",
  "/careers", "/trust-and-safeguarding", "/technology", "/plans", "/plans#founding", "/faqs", "/stay-safe", "/contact", "/arrange-a-visit",
  "/book", "/legal/privacy-policy", "/legal/cookie-policy", "/legal/terms", "tel:999", "tel:101",
];

export type FlatField = { page: string; section: string; path: string; label: string; crumbs: string; value: string };

/** Every text value in the content, for site-wide search in the editor. */
export function flatten(content: Record<string, Record<string, unknown>>): FlatField[] {
  const out: FlatField[] = [];
  for (const [page, sections] of Object.entries(content)) {
    for (const [section, value] of Object.entries(sections)) {
      const walk = (v: unknown, path: string[], crumbs: string[]) => {
        if (typeof v === "string" || typeof v === "number") {
          out.push({ page, section, path: path.join("."), label: crumbs[crumbs.length - 1] ?? sectionLabel(page, section), crumbs: crumbs.join(" › "), value: String(v) });
        } else if (Array.isArray(v)) {
          v.forEach((item, i) => walk(item, [...path, String(i)], [...crumbs, itemTitle(item, i)]));
        } else if (v && typeof v === "object") {
          for (const [k, child] of Object.entries(v)) walk(child, [...path, k], [...crumbs, fieldLabel(k)]);
        }
      };
      walk(value, [], []);
    }
  }
  return out;
}

/** Sections the website can hide. Others (menus, settings, labels) are always needed. */
const hideable: Record<string, string> = {
  settings: "emergency scope",
  home: "hero cards story film services audiences howItWorks plans welfare international technology trust coverage faqs whatWeDontDo closing",
  about: "hero story vision mission values scope closing",
  howItWorks: "hero steps beforeVisit emergency",
  trust: "hero commitments people verified",
  technology: "hero intro install phones apps privacy connect",
  services: "hero list",
  serviceDetail: "hero includes visits steps others",
  welfare: "hero emergency when during prices request",
  international: "hero help includes plans register",
  organisations: "hero partners partner",
  careers: "hero offer seek training apply",
  faqs: "hero emergency",
  staySafe: "hero genuine never unsure report",
  contact: "hero details pathways coverage",
  arrange: "hero aside",
  plans: "hero features founding international oneOff smallPrint",
  book: "hero",
  legal: "banner",
};

export function canHide(page: string, section: string) {
  return (hideable[page] ?? "").split(" ").includes(section);
}

const sectionHelp: Record<string, string> = {
  meta: "What Google shows for this page, and the picture used when someone shares it. Leave blank to use the site-wide settings.",
  "settings.header": "The menu at the top of every page. Turn on “Highlight” to make a menu item stand out.",
  "settings.coverage": "The towns and postcode districts AngelCheck covers. The postcode checker, booking and enquiry forms all use this list.",
  "settings.emails": "Who gets an email when a form is sent, and the confirmation email customers receive. Emails send once RESEND_API_KEY and EMAIL_FROM are set on the server. {name}, {form} and {ref} are filled in.",
  "settings.autoReply": "Sent once a day at most to each person who emails hello@ or another of your addresses. The greeting, sign-off and emergency note come from the Emails section. Don’t promise a time you can’t always keep. Switch it on or off under Automations in the menu.",
  "settings.seo": "How the site appears in Google and when shared on social media.",
  "shared.services": "Each service appears on the Services page, the home page and has its own page at /services/… The web address comes from its link.",
  "shared.faqs": "Every question on the FAQs page. The home page shows the first few (set the number under Home › FAQs preview).",
  "legal.pages": "Each legal page lives at /legal/ followed by its web address.",
  "plans.cards": "Labels on the price cards. Plan names and prices themselves are under Plans & prices in the menu.",
  "forms.ask": "The booking, enquiry and welfare check forms ask these one at a time. Keep words in {curly brackets}: they’re filled in for each person.",
  "forms.options": "The choices people pick from in the forms. Keep each “value” short and don’t change it for existing choices: it’s how requests are sorted in the admin.",
  "forms.thanks": "Shown after someone sends a form, and used as the text of their confirmation email. The “check your email” note appears on the website only, while confirmation emails are switched on.",
  "settings.privacy": "How long requests are kept. Every night, closed and declined requests older than this are deleted automatically. Paid bookings are kept for the accounts.",
  "staySafe.never": "Only list things AngelCheck really never does. Families will rely on this to spot a fake.",
  "home.film": "The 45–60 second homepage film. This section only appears once a film is added. It never plays by itself or with sound unasked: visitors press play. Add a captions file so people can follow without sound.",
  "home.whatWeDontDo": "Tells visitors what AngelCheck is not, so nobody mistakes it for a care home or a carer service. Add, remove or reorder the points under Items. It sits just above the closing call to action.",
  "book.flow": "Every label, button and message in the online booking steps.",
};

export function helpFor(page: string, section: string) {
  return sectionHelp[`${page}.${section}`] ?? sectionHelp[section] ?? null;
}
