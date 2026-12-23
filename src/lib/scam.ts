/**
 * Scam checks on what visitors type. Pure helpers, no network calls.
 * Nothing here ever blocks a message: a real family must always get through.
 */

const LINK = /https?:\/\/|www\.|[\p{L}\d-]+\.[\p{L}]{2,}/iu;

/**
 * A name that is safe to greet someone with in our automatic emails, or "" if it isn't one.
 * Anyone can type any address into a form, so without this a scammer could put a message and a
 * link in the name box and have AngelCheck email it to a stranger from our own address.
 */
export function greetingName(raw: string | null | undefined) {
  const name = (raw ?? "")
    .replace(/[\p{C}[\](){}<>*_"\\|`]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const digits = name.match(/\d/g)?.length ?? 0;
  if (!name || name.length > 60 || name.split(" ").length > 6 || digits > 3 || /[@/:£$€]/.test(name) || LINK.test(name)) return "";
  return name;
}

type Checked = { type: string; full_name?: string | null; message?: string | null; payload?: Record<string, unknown> | null };

// Each of these is enough on its own to ask the team to look twice.
const STRONG: [RegExp, string][] = [
  [/\b(gift ?cards?|itunes cards?|bitcoin|crypto(currency)?|usdt|western union|moneygram|wire transfer)\b/i, "Mentions gift cards, crypto or money transfers"],
  [/\b(new|changed?|updated?|different)\b.{0,30}\b(bank|account|payment|sort code)\b.{0,20}\b(details?|number|info(rmation)?)\b/i, "Talks about new or changed bank details"],
  [/\b(over-?paid|overpay(ment)?|refund|send|return|pay)\b.{0,40}\b(the )?(difference|excess|balance|extra)\b.{0,40}\b(to|back|agent|courier|driver)\b/i, "Asks for part of a payment to be sent on or back"],
  [/\b(password|passcode|one[- ]time (code|password)|verification code|security code|login details|remote access|anydesk|teamviewer)\b/i, "Mentions passwords, codes or remote access"],
  [/\b(bit\.ly|tinyurl\.com|t\.me|goo\.gl|is\.gd|cutt\.ly|rb\.gy|rebrand\.ly)\//i, "Has a shortened link that hides where it goes"],
];

// These are common in genuine messages too, so it takes two.
const WEAK: [RegExp, string][] = [
  [/https?:\/\/|www\./i, "Has a link in the message"],
  [/\b(seo|backlinks?|rank(ing)? (higher|on google|#?1)|first page of google|web(site)? (re)?design|increase (your )?traffic|guest post)\b/i, "Looks like a sales pitch"],
  [/\b(overdue|unpaid|outstanding)\b.{0,20}\binvoice\b|\binvoice\b.{0,20}\b(attached|overdue|unpaid)\b/i, "Talks about an unpaid invoice"],
  [/\b(urgent(ly)?|immediately|within 24 hours|final notice|legal action|suspended)\b/i, "Pushes you to act fast"],
];

/**
 * Reasons the team should check a message before acting on it. Empty means nothing stood out,
 * not that it is safe. Welfare requests are never flagged, so a real concern can't be put off.
 */
export function scamSigns(e: Checked): string[] {
  if (e.type === "welfare") return [];
  const text = [e.full_name, e.message, ...Object.values(e.payload ?? {}).filter((v) => typeof v === "string")].filter(Boolean).join("\n");
  const strong = STRONG.filter(([re]) => re.test(text)).map(([, why]) => why);
  if (e.full_name && !greetingName(e.full_name)) strong.push("The name box doesn’t hold a normal name");
  const weak = WEAK.filter(([re]) => re.test(text)).map(([, why]) => why);
  return strong.length || weak.length > 1 ? [...strong, ...weak] : [];
}
