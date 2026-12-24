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

export const checkIdeas = ["ID checked", "DBS checked", "References checked", "Safeguarding trained", "First aid trained", "Dementia aware"];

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
