// Default plans and prices from the AngelCheck brief. Prices are in pence and
// include applicable VAT. When Supabase is configured these are overridden by
// the `plans` table, which the admin area can edit.

export type PlanKind = "subscription" | "international" | "one-off";

export type Plan = {
  id: string;
  kind: PlanKind;
  name: string;
  summary: string;
  allowance: string;
  features: string[];
  standardPence: number;
  introPence: number | null; // launch / introductory price, if any
  highlight?: boolean;
  active: boolean;
  sort: number;
  deletedAt?: string | null; // set when deleted in the admin (row kept for old payments)
};

export const BILLING_PERIODS_PER_YEAR = 13;
export const FOUNDING_CUSTOMER_LIMIT = 50;
export const FOUNDING_OFFER_MONTHS = 3;

export const defaultPlans: Plan[] = [
  {
    id: "essential",
    kind: "subscription",
    name: "Essential",
    summary: "Local check-ins, companionship and authorised updates.",
    allowance: "Four 30-minute visits every 4 weeks",
    features: ["Four 30-minute visits", "Local check-ins", "Companionship", "Authorised updates"],
    standardPence: 12900,
    introPence: 10900,
    active: true,
    sort: 1,
  },
  {
    id: "reassurance",
    kind: "subscription",
    name: "Reassurance",
    summary: "Weekly companionship, agreed practical support and authorised updates.",
    allowance: "Four 60-minute visits every 4 weeks",
    features: ["Four 60-minute visits", "Weekly companionship", "Agreed practical support", "Authorised updates"],
    standardPence: 19900,
    introPence: 17900,
    highlight: true,
    active: true,
    sort: 2,
  },
  {
    id: "enhanced",
    kind: "subscription",
    name: "Enhanced",
    summary: "More frequent connection, personalised arrangements and authorised updates.",
    allowance: "Eight 60-minute visits every 4 weeks",
    features: ["Eight 60-minute visits", "More frequent connection", "Personalised arrangements", "Authorised updates"],
    standardPence: 38900,
    introPence: 34900,
    active: true,
    sort: 3,
  },
  {
    id: "daily-connection",
    kind: "subscription",
    name: "Daily Connection",
    summary: "Ongoing service reviews and personalised support every weekday.",
    allowance: "Twenty 60-minute weekday visits every 4 weeks",
    features: ["Twenty 60-minute weekday visits", "Ongoing service reviews", "Personalised support", "Authorised updates"],
    standardPence: 94900,
    introPence: 84900,
    active: true,
    sort: 4,
  },
  {
    id: "global-reassurance",
    kind: "international",
    name: "Global Reassurance",
    summary: "Arranged communication and selective updates for families overseas.",
    allowance: "Two 60-minute visits every 4 weeks",
    features: ["Two 60-minute visits", "Arranged communication", "Selective updates", "Agreed emergency contacts"],
    standardPence: 21900,
    introPence: 17900,
    active: true,
    sort: 5,
  },
  {
    id: "global-reassurance-plus",
    kind: "international",
    name: "Global Reassurance Plus",
    summary: "More frequent visits and enhanced communication across time zones.",
    allowance: "Four 60-minute visits every 4 weeks",
    features: ["Four 60-minute visits", "More frequent visits", "Enhanced communication", "Optional visit credits"],
    standardPence: 41900,
    introPence: 34900,
    highlight: true,
    active: true,
    sort: 6,
  },
  { id: "visit-30", kind: "one-off", name: "30-minute local wellbeing visit", summary: "A short local check-in.", allowance: "30 minutes", features: [], standardPence: 3500, introPence: 2900, active: true, sort: 10 },
  { id: "visit-60", kind: "one-off", name: "60-minute wellbeing visit", summary: "Time for a proper conversation.", allowance: "60 minutes", features: [], standardPence: 5200, introPence: 4500, active: true, sort: 11 },
  { id: "visit-90", kind: "one-off", name: "90-minute wellbeing visit", summary: "A longer, unhurried visit.", allowance: "90 minutes", features: [], standardPence: 7500, introPence: 6500, active: true, sort: 12 },
  { id: "companionship-120", kind: "one-off", name: "Two-hour companionship visit", summary: "Tea, a walk or a shared hobby.", allowance: "2 hours", features: [], standardPence: 9800, introPence: 8500, active: true, sort: 13 },
  { id: "welfare-standard", kind: "one-off", name: "Standard one-off welfare check", summary: "Assessed non-emergency contact attempt.", allowance: "After screening", features: [], standardPence: 11900, introPence: 9900, active: true, sort: 14 },
  { id: "welfare-priority", kind: "one-off", name: "Priority welfare check", summary: "Subject to screening and availability. Not an emergency service.", allowance: "After screening", features: [], standardPence: 16900, introPence: 14900, active: true, sort: 15 },
  { id: "welfare-additional", kind: "one-off", name: "Additional welfare visit", summary: "A follow-up visit where agreed.", allowance: "After screening", features: [], standardPence: 7900, introPence: 6900, active: true, sort: 16 },
];

export function gbp(pence: number, opts: { decimals?: boolean } = {}) {
  const v = pence / 100;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: opts.decimals || v % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(v);
}

export function annualEquivalent(pencePerPeriod: number) {
  return pencePerPeriod * BILLING_PERIODS_PER_YEAR;
}
