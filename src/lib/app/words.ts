// Plain-language wording and choices shared by the app's pages and its server code.
// Words inside say() are in English here and translated where they are shown.

import { inEnglish, say, type T } from "../i18n/translate";

export type VisitStatus = "requested" | "confirmed" | "on_way" | "arrived" | "finished" | "no_answer" | "cancelled";

/** What the family sees on the small label. */
export const statusLabel: Record<VisitStatus, string> = {
  requested: say("Finding a visitor"),
  confirmed: say("Confirmed"),
  on_way: say("On the way"),
  arrived: say("Happening now"),
  finished: say("Finished"),
  no_answer: say("No answer"),
  cancelled: say("Cancelled"),
};

export const liveStatuses: VisitStatus[] = ["on_way", "arrived"];
export const openStatuses: VisitStatus[] = ["requested", "confirmed", "on_way", "arrived"];

export const taskIdeas = [
  say("A chat and a cup of tea"),
  say("Check all is well at home"),
  say("A short walk together"),
  say("Help with a phone or tablet"),
  say("Read or play a game"),
  say("Pick up a few shopping bits"),
  say("Help to make a light meal"),
  say("Water the plants"),
];

export const moods = [
  { id: "great", label: say("In great spirits") },
  { id: "good", label: say("Happy and well") },
  { id: "okay", label: say("Doing okay") },
  { id: "low", label: say("A little low today") },
] as const;
/** Why a visitor is running late. Families never see it. `office` is how the office reads it. */
export const delayReasons = [
  { id: "traffic", label: say("Traffic"), office: "Traffic" },
  { id: "visit", label: say("My last visit ran over"), office: "Their last visit ran over" },
  { id: "transport", label: say("Bus or train delay"), office: "Bus or train delay" },
  { id: "car", label: say("Car trouble"), office: "Car trouble" },
  { id: "address", label: say("I can’t find the address"), office: "They can’t find the address" },
  { id: "other", label: say("Something else"), office: "Something else" },
] as const;
export const delayReason = (id: string) => delayReasons.find((r) => r.id === id)?.office ?? "Something else";

export const moodLabel = (id: string, t: T = inEnglish) => t(moods.find((m) => m.id === id)?.label ?? "Doing okay");

/** What the office must record before a visitor can be approved. `badge` is what families see once it's done. */
export const vetChecks = [
  { key: "identity", title: "Identity", badge: say("ID checked"), ask: "What did you look at?", ways: ["Passport", "Driving licence", "Other photo ID"], dated: "When did you see it?", confirm: "I’ve held the original, and the photo is them.", help: "Compare the original with the person in front of you. The photo they sent only helps you get ready." },
  { key: "work", title: "Right to work in the UK", badge: "", ask: "How did you check?", ways: ["Share code on GOV.UK", "Original documents", "Digital identity service"], dated: "When did you check?", confirm: "I did this check myself and kept a dated copy.", help: "Do this for everyone, before their first visit. A photo or scan of a document doesn’t count. Keep the copy while they’re with you and for 2 years after." },
  { key: "dbs", title: "DBS", badge: say("DBS checked"), ask: "Which level is it?", ways: ["Basic", "Standard", "Enhanced", "Enhanced with adults’ barred list"], dated: "Date on the certificate", confirm: "I’ve seen the original certificate and it’s suitable for this work.", help: "Look at the original paper certificate, not a copy. There’s no need to keep a copy here." },
  { key: "references", title: "References", badge: say("References checked"), ask: "How did they reply?", ways: ["By phone", "In writing", "Both"], dated: "When did you hear from the second one?", confirm: "I’ve heard from both referees and I’m happy with what they said.", help: "Check each referee is who they say they are." },
  { key: "training", title: "Safeguarding training", badge: say("Safeguarding trained"), ask: "How did they do it?", ways: ["With us", "Certificate from elsewhere"], dated: "When did they finish?", confirm: "I’ve seen proof they finished it.", help: "They should know how to spot a worry and who to tell." },
] as const;
export type VetKey = (typeof vetChecks)[number]["key"];
/** Extra training the office can tick by hand. */
export const extraChecks = [say("First aid trained"), say("Dementia aware")];

export const workRoutes = [
  { value: "passport", label: say("I have a British or Irish passport") },
  { value: "share", label: say("I have a share code") },
  { value: "other", label: say("I have other documents") },
];
export const dbsAnswers = [
  { value: "have", label: say("I have a certificate") },
  { value: "service", label: say("I’m on the Update Service") },
  { value: "need", label: say("I need one") },
];
export const labelOf = (list: { value: string; label: string }[], value = "") => list.find((x) => x.value === value)?.label ?? "";

export const relationships = [say("Mum"), say("Dad"), say("Grandparent"), say("Partner"), say("Brother or sister"), say("Son or daughter (18+)"), say("Friend"), say("Neighbour"), say("Me")];

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "";
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((w) => w[0]?.toUpperCase())
    .join("");

export function minutesLabel(m: number, t: T = inEnglish) {
  if (m < 60) return t("{n} minutes", { n: m });
  if (m === 60) return t("1 hour");
  return m % 60 === 0 ? t("{n} hours", { n: m / 60 }) : t("{h} hr {m} min", { h: Math.floor(m / 60), m: m % 60 });
}

/** Private photos are only given to people who are signed in. */
export const photoUrl = (name: string) => `/connect/photo/${name}`;

/** Photo behind a visit card when the person has no photo of their own. Never a portrait, which could pass for them. */
const covers = ["/images/regular-wellbeing-check.jpg", "/images/friends-laughing-together.jpg", "/images/neighbourhood-walk.jpg", "/images/independent-living-support.jpg", "/images/international-family-reassurance.jpg"];
export const coverFor = (index: number) => covers[index % covers.length];
/** Three photos for a home card that changes: theirs first, then ours, starting somewhere different for each person. */
export const coversFor = (own: string[], index = 0) => [...new Set([...own, ...covers.map((_, i) => coverFor(index + i))])].slice(0, 3);

/** More for a screen with several cards. "You can't always be there" is left out: it is the same picture as the wellbeing check. */
const moreCovers = ["/images/one-off-wellbeing-check.jpg", "/images/trust-and-safeguarding.jpg", "/images/community-wellbeing.jpg", "/images/you-cant-always-be-there-we-can-doorstep.jpg", "/images/compassionate-home-care-visit.jpg"];
/**
 * Photos for cards shown together, so that no photo is ever on two of them: up to three each, fewer when there are many cards.
 * Each card starts with the photo it asks for (`first`) if no card before it has it. `alone` cards show only that one.
 */
export function dealCovers(cards: { first: string; alone?: boolean }[]): string[][] {
  const used = new Set<string>();
  const take = (src: string | undefined) => (src && !used.has(src) ? (used.add(src), [src]) : []);
  const next = () => take([...covers, ...moreCovers].find((src) => !used.has(src)));
  const out = cards.map((c) => take(c.first));
  cards.forEach((c, i) => { if (!out[i].length) out[i] = next(); });
  for (let turn = 2; turn <= 3; turn++) {
    const more = cards.map((c, i) => i).filter((i) => !cards[i].alone && out[i].length);
    // Everyone gets another one, or nobody does.
    if ([...covers, ...moreCovers].filter((src) => !used.has(src)).length < more.length) break;
    for (const i of more) out[i].push(...next());
  }
  // Only with more cards than photos.
  return out.map((photos, i) => (photos.length ? photos : [cards[i].first]));
}

/** The opening screen's photos, three at most, and which part to keep in view on a phone. A photo without our uniform sits between two with it. */
export const welcomePhotos = [
  { src: "/images/regular-wellbeing-check.jpg", focus: "57% 0%" },
  { src: "/images/smiling-client-at-home.jpg", focus: "42% 0%" },
  { src: "/images/international-family-reassurance.jpg", focus: "38% 0%" },
];

/** What the office confirms before body cameras can be switched on. */
export const cameraReady = [
  { key: "dpia", label: "We’ve written our privacy risk assessment (a DPIA) for cameras in people’s homes, including sound" },
  { key: "notice", label: "Our privacy notice says who we film, why, how long we keep it and how to ask for it" },
  { key: "team", label: "Our visitors know how to use the camera, when to ask, and when to turn it off" },
] as const;
/** What the office thinks through before a camera is used in someone's home. Every tick is needed for a yes. */
export const checkWhy = ["The family asked for it", "The person asked for it", "Past falls or accidents", "To keep the visitor safe", "A worry was raised before"];
export const checkTicks = [
  { key: "person", label: "They know what a camera records, and that they can say no at any visit" },
  { key: "home", label: "Anyone else who lives there, or is often there, knows about it too" },
  { key: "less", label: "Something simpler, such as a phone call to the family, wouldn’t do the job" },
  { key: "private", label: "The visitor knows when it must be off: the bathroom, dressing and private calls" },
] as const;
/** How many months an assessment lasts before it has to be done again. */
export const checkMonths = [3, 6, 12];
/** How many days a recording can be kept. */
export const cameraKeep = [7, 14, 30, 60, 90];
export const cameraWhy = ["A family asked about it", "A worry or complaint", "An accident or injury", "The police or council asked", "To delete it"];

/** A booking that is saved but not paid: its payment link, and the screen in the app that shows it. */
export type Unpaid = { token: string; back: string };
/** Where someone lands who leaves the payment page: the booking screen, just as they left it. */
export const unpaidUrl = (u: Unpaid) => `/connect/book?unpaid=${encodeURIComponent(u.token)}&back=${encodeURIComponent(u.back)}`;
