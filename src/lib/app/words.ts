// Plain-language wording and choices shared by the app's pages and its server code.

export type VisitStatus = "requested" | "confirmed" | "on_way" | "arrived" | "finished" | "no_answer" | "cancelled";

/** What the family sees on the small label. */
export const statusLabel: Record<VisitStatus, string> = {
  requested: "Finding a visitor",
  confirmed: "Confirmed",
  on_way: "On the way",
  arrived: "Happening now",
  finished: "Finished",
  no_answer: "No answer",
  cancelled: "Cancelled",
};

export const liveStatuses: VisitStatus[] = ["on_way", "arrived"];
export const openStatuses: VisitStatus[] = ["requested", "confirmed", "on_way", "arrived"];

export const taskIdeas = [
  "A chat and a cup of tea",
  "Check all is well at home",
  "A short walk together",
  "Help with a phone or tablet",
  "Read or play a game",
  "Pick up a few shopping bits",
  "Help to make a light meal",
  "Water the plants",
];

export const moods = [
  { id: "great", label: "In great spirits" },
  { id: "good", label: "Happy and well" },
  { id: "okay", label: "Doing okay" },
  { id: "low", label: "A little low today" },
] as const;
export const moodLabel = (id: string) => moods.find((m) => m.id === id)?.label ?? "Doing okay";

/** What the office must record before a visitor can be approved. `badge` is what families see once it's done. */
export const vetChecks = [
  { key: "identity", title: "Identity", badge: "ID checked", ask: "What did you look at?", ways: ["Passport", "Driving licence", "Other photo ID"], dated: "When did you see it?", confirm: "I’ve held the original, and the photo is them.", help: "Compare the original with the person in front of you. The photo they sent only helps you get ready." },
  { key: "work", title: "Right to work in the UK", badge: "", ask: "How did you check?", ways: ["Share code on GOV.UK", "Original documents", "Digital identity service"], dated: "When did you check?", confirm: "I did this check myself and kept a dated copy.", help: "Do this for everyone, before their first visit. A photo or scan of a document doesn’t count. Keep the copy while they’re with you and for 2 years after." },
  { key: "dbs", title: "DBS", badge: "DBS checked", ask: "Which level is it?", ways: ["Basic", "Standard", "Enhanced", "Enhanced with adults’ barred list"], dated: "Date on the certificate", confirm: "I’ve seen the original certificate and it’s suitable for this work.", help: "Look at the original paper certificate, not a copy. There’s no need to keep a copy here." },
  { key: "references", title: "References", badge: "References checked", ask: "How did they reply?", ways: ["By phone", "In writing", "Both"], dated: "When did you hear from the second one?", confirm: "I’ve heard from both referees and I’m happy with what they said.", help: "Check each referee is who they say they are." },
  { key: "training", title: "Safeguarding training", badge: "Safeguarding trained", ask: "How did they do it?", ways: ["With us", "Certificate from elsewhere"], dated: "When did they finish?", confirm: "I’ve seen proof they finished it.", help: "They should know how to spot a worry and who to tell." },
] as const;
export type VetKey = (typeof vetChecks)[number]["key"];
/** Extra training the office can tick by hand. */
export const extraChecks = ["First aid trained", "Dementia aware"];

export const workRoutes = [
  { value: "passport", label: "I have a British or Irish passport" },
  { value: "share", label: "I have a share code" },
  { value: "other", label: "I have other documents" },
];
export const dbsAnswers = [
  { value: "have", label: "I have a certificate" },
  { value: "service", label: "I’m on the Update Service" },
  { value: "need", label: "I need one" },
];
export const labelOf = (list: { value: string; label: string }[], value = "") => list.find((x) => x.value === value)?.label ?? "";

export const relationships = ["Mum", "Dad", "Grandparent", "Partner", "Brother or sister", "Son or daughter (18+)", "Friend", "Neighbour", "Me"];

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "";
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((w) => w[0]?.toUpperCase())
    .join("");

export const minutesLabel = (m: number) => (m < 60 ? `${m} minutes` : m === 60 ? "1 hour" : m % 60 === 0 ? `${m / 60} hours` : `${Math.floor(m / 60)} hr ${m % 60} min`);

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
/** How many days a recording can be kept. */
export const cameraKeep = [7, 14, 30, 60, 90];
export const cameraWhy = ["A family asked about it", "A worry or complaint", "An accident or injury", "The police or council asked", "To delete it"];
