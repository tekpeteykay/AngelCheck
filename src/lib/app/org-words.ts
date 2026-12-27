import type { OrgSettings, Referral, ReferralDetails } from "./store";

// Wording and choices for organisations, shared by their screens, the office's and the server.
// Both only ever see English, so these words aren't translated.

export const orgKinds = [
  { value: "council", label: "Council" },
  { value: "health", label: "NHS or health" },
  { value: "housing", label: "Housing" },
  { value: "charity", label: "Charity" },
  { value: "care", label: "Care provider" },
  { value: "other", label: "Something else" },
];
export const billings: { value: OrgSettings["billing"]; label: string; each: string }[] = [
  { value: "week", label: "Every week", each: "every week" },
  { value: "2weeks", label: "Every 2 weeks", each: "every 2 weeks" },
  { value: "4weeks", label: "Every 4 weeks", each: "every 4 weeks" },
  { value: "month", label: "Every month", each: "every month" },
];
export const fundings: { value: OrgSettings["funding"]; label: string }[] = [
  { value: "unknown", label: "Not known yet" },
  { value: "public", label: "Public funds" },
  { value: "person", label: "The person pays them" },
  { value: "other", label: "Another way" },
];
export const sharingRules: { value: OrgSettings["without_sharing"]; label: string; text: string }[] = [
  { value: "each", label: "We decide each time", text: "The office decides when it reads the referral." },
  { value: "yes", label: "Yes", text: "They can have visits, and the organisation only sees totals and the bill." },
  { value: "no", label: "No", text: "The organisation can only refer people who agree to share their visits." },
];
export const visitLengths = [30, 60, 90, 120];

export const groups = ["Older adult", "Living with dementia", "Disabled adult", "Home from hospital", "Mental health support", "Looks after someone else", "Someone else"];
export const wishes = ["Once a week", "Twice a week", "Every weekday", "Every 2 weeks", "Just once", "Not sure yet"];
export const askedHow = ["In person", "By phone", "By video call", "In writing"];

export const referralLabel: Record<Referral["status"], string> = { new: "Waiting for AngelCheck", accepted: "Having visits", declined: "Not taken on", ended: "Ended" };

export const blankSettings = (from: string): OrgSettings => ({ billing: "month", billing_from: from, rates: {}, charge_no_answer: true, po: "", funding: "unknown", wellbeing: true, without_sharing: "each", contact_name: "", contact_phone: "", tell_report: false, tell_bill: false });
export const blankDetails: ReferralDetails = { name: "", phone: "", address_line: "", town: "", postcode: "", contact_name: "", contact_phone: "", own_ref: "", group: "", reason: "", wish: "", needs: "" };

/** "£1,250.00" from pence. */
export const money = (pence: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
