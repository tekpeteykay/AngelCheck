import { say } from "@/lib/i18n/translate";
import type { Role } from "./store";

// The guide people see the first time they open each screen (components/app/Guide.tsx).
// Each tip points at the part of the screen marked data-guide="<at>". A tip whose part isn't on the screen waits
// until the first time it is. Titles and texts for the office are in English only, like its screens.

export type Tip = {
  at: string;
  title: string;
  text: string;
  /** Said instead to the office on a computer, where there is a mouse and nothing to swipe. In English only. */
  mouse?: { title: string; text: string };
  /** Tapping the lit part opens it. Left out where a tap would do something real, such as telling a family: there it only moves the guide on. */
  go?: true;
};

const day: Tip = { at: "day", title: say("Look at any day"), text: say("Tap a day to see its visits. A dot means there’s one that day.") };
const swipeVisit: Tip = { at: "swipe", title: say("Swipe to change it"), text: say("Slide a visit to the left to move it or cancel it."), mouse: { title: "Change it from here", text: "Point at a visit and click the three dots to move it or cancel it." } };
const visit: Tip = { at: "visit", title: say("Open a visit"), text: say("Tap a visit to see everything about it."), go: true };
const hold: Tip = { at: "hold", title: say("Hold for a quick look"), text: say("Press and hold a visit to see it at a glance, with shortcuts underneath."), mouse: { title: "A quick look", text: "Click a visit with the right button to see it at a glance." } };
const bell: Tip = { at: "bell", title: say("Your news"), text: say("Tap the bell to see what’s happened. A number means there’s something new."), go: true };
const start = say("Start here");
const photo: Tip = { at: "photo", title: say("Add a photo"), text: say("Tap the little camera to add a photo or change it.") };
const settings: Tip[] = [
  { at: "me", title: say("Your details"), text: say("Tap Edit to change your name or phone number."), go: true },
  { at: "push", title: say("Phone notifications"), text: say("Switch these on to hear as soon as something happens.") },
  { at: "language", title: say("Language"), text: say("Tap here to use the app in another language."), go: true },
  { at: "theme", title: say("Dark mode"), text: say("Choose light, dark, or the same as your phone.") },
];
const steady: Tip = { at: "next", title: say("One question at a time"), text: say("Answer, then tap here. We save your answers as you go, so you can stop and come back.") };

/** By screen. A name with a role in front is for that role only and wins over the plain name. */
export const guides: Record<string, Tip[]> = {
  "sign-in": [
    { at: "language", title: say("Choose your language"), text: say("Tap here to use the app in another language."), go: true },
    { at: "email", title: say("Sign in or join"), text: say("Type your email here and we’ll send you a code. There’s no password to remember.") },
  ],

  // ---------- families ----------
  "home-empty": [{ at: "add", title: start, text: say("Tap this to tell us who you’d like us to visit."), go: true }],
  "client:home": [
    { at: "live", title: say("A visit is happening now"), text: say("Tap here to follow it as it happens."), go: true },
    { at: "soon", title: say("Your next visit"), text: say("Tap the card to see who’s coming and when."), go: true },
    { at: "book", title: say("Book a visit"), text: say("Tap the green plus whenever you’d like us to pop round."), go: true },
    { at: "person", title: say("Your people"), text: say("Tap someone to see their page, change their details or share their visits with family."), go: true },
    bell,
  ],
  "client:visits": [day, visit, swipeVisit, hold, { at: "start", title: say("Book a visit"), text: say("Tap here to book your first one."), go: true }],
  "client:visit": [
    { at: "progress", title: say("How it’s going"), text: say("This line fills up as the visit goes from booked to finished.") },
    { at: "pay", title: say("Pay for the visit"), text: say("Tap Pay now when you’re ready. You’ll come straight back here afterwards.") },
    { at: "change", title: say("Change of plan?"), text: say("Use these to move the visit or cancel it.") },
    { at: "thanks", title: say("Say thank you"), text: say("Tap the heart, and your visitor will see it.") },
    { at: "rate", title: say("Say how it went"), text: say("Tap a star to rate the visit. You can add a few words too.") },
    { at: "visitor", title: say("Your visitor"), text: say("Tap here to read about them."), go: true },
    { at: "message", title: say("Ask us anything"), text: say("Tap here to write to your visitor and our team."), go: true },
  ],
  "client:person": [
    { at: "edit", title: say("Keep their details right"), text: say("Tap Edit to change their address, phone number or anything we should know."), go: true },
    photo,
    { at: "book", title: say("Book a visit"), text: say("Tap here to book a visit for them."), go: true },
    { at: "share", title: say("Share with family"), text: say("Tap here to let someone else follow their visits too."), go: true },
  ],
  "client:visitor": [{ at: "book", title: say("Ask for them again"), text: say("Tap here to ask for them on your next visit."), go: true }],

  // Booking: one small guide for each step.
  "book-who": [
    { at: "person", title: say("Who is the visit for?"), text: say("Tap their name to carry on."), go: true },
    { at: "new", title: say("Someone new"), text: say("Tap here to add another person."), go: true },
  ],
  "book-what": [
    { at: "often", title: say("Just once, or regularly?"), text: say("Tap one to see what we offer.") },
    { at: "offer", title: say("Pick a visit"), text: say("Tap the one you’d like. You won’t pay anything yet."), go: true },
    { at: "length", title: "How long?", text: "Tap how long the visit should be." },
  ],
  "book-when": [
    { at: "days", title: say("Choose your days"), text: say("Tap the days you’d like us to come.") },
    { at: "day", title: say("Choose a day"), text: say("Tap a day. The arrows show other weeks.") },
    { at: "time", title: say("Choose a time"), text: say("Tap the time that suits best.") },
    { at: "next", title: say("Then tap here"), text: say("This button takes you to the next step.") },
  ],
  "book-extras": [
    { at: "ideas", title: say("Things to do together"), text: say("Tap as many as you like.") },
    { at: "visitor", title: say("Ask for someone you know?"), text: say("Tap a face to ask for them.") },
    { at: "note", title: say("Anything we should know?"), text: say("Write a note for your visitor here.") },
  ],
  "book-camera": [{ at: "camera", title: say("You choose"), text: say("Tap yes or no. You can change your mind at any time.") }],
  "book-check": [
    { at: "change", title: say("Something not right?"), text: say("Tap Change beside anything you’d like to alter.") },
    { at: "agree", title: say("Tick to agree"), text: say("Have a read, then tap the box.") },
    { at: "send", title: say("Finish your booking"), text: say("Tap here when it all looks right.") },
  ],

  // Adding someone, and a visitor's own details.
  "add-person": [{ at: "answers", title: say("Tap an answer"), text: say("We’ll take you straight to the next question.") }, steady],
  "add-check": [{ at: "save", title: say("Have a read"), text: say("If it all looks right, tap here to save it.") }],
  checks: [steady],

  // ---------- everyone ----------
  messages: [{ at: "chat", title: say("Open a chat"), text: say("Tap a name to read and write messages."), go: true }, { at: "swipe", title: say("Swipe a chat"), text: say("Slide a chat to the left to mark it as read or unread."), mouse: { title: "Keep one for later", text: "Point at a chat and click the three dots to mark it as read or unread." } }],
  chat: [
    { at: "ideas", title: say("Not sure what to say?"), text: say("Tap one of these to put it in the box. You can change it before you send it.") },
    { at: "write", title: say("Write your message"), text: say("Type here, then tap the green button to send it.") },
  ],
  notices: [{ at: "notice", title: say("What’s new"), text: say("Tap one to go straight to it."), go: true }, { at: "swipe", title: say("Swipe to tidy up"), text: say("Slide a notification to the left to archive it or delete it."), mouse: { title: "Tidy up", text: "Point at a notification and click the three dots to archive it or delete it." } }],
  you: settings,

  // ---------- visitors ----------
  "home-checks": [{ at: "send", title: start, text: say("Tap this to send us your details, so we can get you ready to visit."), go: true }],
  "staff:home": [
    { at: "soon", title: say("Your next visit"), text: say("Tap it for the address, the plan and the buttons you’ll need on the day."), go: true },
    { at: "available", title: say("Find visits"), text: say("Tap here to see visits that need someone, and offer to take them."), go: true },
    bell,
  ],
  available: [{ at: "offer", title: say("Offer to take it"), text: say("Tap this if you can go. The office will confirm, then you’ll see who and where.") }],
  "staff:visits": [day, visit, hold],
  "staff:visit": [{ at: "map", title: say("Look around"), text: say("Slide the map sideways, or with two fingers, to see the streets nearby.") }, { at: "note", title: say("Forgot something?"), text: say("Tap here to add a note after the visit.") }, { at: "message", title: say("Send a message"), text: say("Tap here to write to the family and our team."), go: true }],
  "visit-confirmed": [
    { at: "off", title: say("When you set off"), text: say("Tap this and the family will know you’re coming.") },
    { at: "route", title: say("Getting there"), text: say("Tap Directions to open the way in your map.") },
    { at: "late", title: say("Running late?"), text: say("Tap here to give a new time. Only the office sees the reason.") },
    { at: "none", title: say("Nobody at the door?"), text: say("Tap No answer and we’ll help you with what to do.") },
    { at: "help", title: say("If something goes wrong"), text: say("Tap here to call 999 or alert the office.") },
  ],
  "visit-on_way": [{ at: "slide", title: say("At the door"), text: say("Slide this across when you get there. The family will see that you’ve arrived.") }],
  "visit-arrived": [
    { at: "tasks", title: say("Tick things off"), text: say("Tap each one when it’s done. The family sees them.") },
    { at: "slide", title: say("When it’s time to go"), text: say("Slide this across to say how it went and finish the visit.") },
  ],
  "staff:visitor": [{ at: "edit", title: say("Tell families about you"), text: say("Tap Edit to say a little about yourself and choose the days you work."), go: true }, photo],
  "staff:you": [{ at: "profile", title: say("Your profile"), text: say("Tap here to change what families see about you."), go: true }, ...settings],

  // ---------- the office ----------
  "office:home": [
    { at: "follow", title: "Someone needs you", text: "Tap this to see what happened and who to call.", go: true },
    { at: "stats", title: "Today at a glance", text: "Tap any number to see the list behind it." },
    { at: "ready", title: "Visitors who can go", text: "Approve gives them the visit and tells the family." },
    { at: "vet", title: "New visitors", text: "Tap a name to do their checks and approve them.", go: true },
    { at: "need", title: "Visits with nobody yet", text: "Tap one to choose who should go.", go: true },
    { at: "update", title: "Updates to check", text: "Tap one to read it, then share it with the family.", go: true },
    { at: "map", title: "Today on the map", text: "Tap a face to open the visit. Two fingers move the map.", mouse: { title: "Today on the map", text: "Click a face to open the visit. Drag to move the map." } },
    { at: "team", title: "Visitors and clients", text: "Everyone is in here. Tap to find or add someone.", go: true },
    { at: "follow-ups", title: "Follow-ups", text: "Every worry and missed visit is kept here, with what was done about it.", go: true },
    bell,
  ],
  "office:visits": [{ at: "new", title: "Book for a client", text: "Tap here to add a visit yourself.", go: true }, day, visit, swipeVisit, hold],
  "office:visit": [
    { at: "take", title: "Deal with it", text: "Tap this so the team knows you’re on it. Then call, and add a note of what you did." },
    { at: "done", title: "When it’s sorted", text: "Tap here to say what was done. It stays on record." },
    { at: "close", title: "Never finished", text: "Tap Close this visit to say what happened, so it doesn’t stay open." },
    { at: "offers", title: "They can do this visit", text: "Approve one, and we’ll tell the family who’s coming." },
    { at: "assign", title: "Choose who goes", text: "Tap here to pick a visitor yourself.", go: true },
    { at: "update", title: "Share the update", text: "Change any words that need it, then tap here. The family sees it straight away." },
    { at: "change", title: "Change of plan?", text: "Use these to move the visit or cancel it." },
    { at: "message", title: "Send a message", text: "Tap here to write to the family and the visitor.", go: true },
  ],
  "follow-ups": [
    { at: "take", title: "Deal with it", text: "Tap this so the team knows you’re on it. Then call, and add a note of what you did." },
    { at: "done", title: "When it’s sorted", text: "Tap here to say what was done. It stays on record." },
  ],
  "office:team": [
    { at: "tabs", title: "Two lists", text: "Tap to switch between visitors and clients." },
    { at: "search", title: "Find someone", text: "Type part of a name here." },
    { at: "add", title: "Add someone", text: "Tap here and we’ll email them how to get started.", go: true },
  ],
  "office:visitor": [
    { at: "checks", title: "Checks and approval", text: "Tap here to record their checks. They can’t take visits until you approve them.", go: true },
    { at: "edit", title: "Their details", text: "Tap Edit to change their profile or phone number.", go: true },
  ],
  "visitor-checks": [
    { at: "record", title: "Do each check", text: "Tap here once you’ve done it, and write down what you saw.", go: true },
    { at: "decide", title: "Then decide", text: "The Approve button shows here once every check is done." },
  ],
  "office:person": [
    { at: "edit", title: "Their details", text: "Tap Edit to change their address or anything a visitor should know.", go: true },
    { at: "book", title: "Book a visit", text: "Tap here to book a visit for them.", go: true },
  ],
  client: [{ at: "people", title: "Who they look after", text: "Tap a name to open it, or add someone new." }],
  "new-visitor": [{ at: "submit", title: "Send their invite", text: "Fill this in, then tap here. They’ll get an email with a link to join." }],
  "new-client": [{ at: "submit", title: "Then tap here", text: "We’ll email them how to sign in. Next you’ll add who we’re visiting." }],
  orgs: [
    { at: "add", title: "Add an organisation", text: "Tap here for a council, charity or anyone else who’ll refer people to you.", go: true },
    { at: "demo", title: "Showing someone?", text: "This opens what an organisation would see, with made-up people." },
  ],
  "office:org": [
    { at: "invite", title: "Let them in", text: "Tap here to invite the people who work there. They only see their own organisation." },
    { at: "settings", title: "How it works for them", text: "Set their prices, how often they pay and what they can see." },
  ],
  referral: [
    { at: "answer", title: "Can we visit?", text: "Read the details below, then answer here. The organisation gets an email." },
    { at: "plan", title: "Plan their visits", text: "Tap here to put a run of visits in the diary." },
  ],
  "camera-check": [{ at: "assess", title: "Before any camera", text: "Go through this with them. A camera is only used if you say yes here, and they say yes at the door." }],

  // ---------- organisations, in English only ----------
  "org-home": [
    { at: "tiles", title: "How it’s going", text: "The main numbers, for the dates you choose." },
    { at: "range", title: "Choose the dates", text: "Tap one, and everything on the page changes to match." },
    { at: "copies", title: "Keep a copy", text: "Download a PDF or a spreadsheet, or print the page." },
    { at: "refer", title: "Refer someone", text: "Tap the green plus to tell us about someone who’d like visits.", go: true },
  ],
  "org-people": [{ at: "person", title: "See how someone is doing", text: "Tap a name for their visits, and to change what they share with you.", go: true }],
  "org-refer": [{ at: "agree", title: "Ask them first", text: "Tell us what they agreed to. They can change their mind whenever they like." }],
  "org-bills": [{ at: "bill", title: "Your bill", text: "What’s due for these dates. The arrows show earlier ones." }],
  "org-you": [{ at: "me", title: "Your details", text: "Tap Edit to change your name or phone number.", go: true }, { at: "push", title: "Phone notifications", text: "Switch these on to hear when we answer a referral." }],

  cameras: [{ at: "switch", title: "Switch cameras on or off", text: "Families are only asked about cameras while this is on." }],
};

const paths: [RegExp, string][] = [
  [/^\/connect$/, "home"],
  [/^\/connect\/sign-in$/, "sign-in"],
  [/^\/connect\/visits$/, "visits"],
  [/^\/connect\/visits\/[^/]+$/, "visit"],
  [/^\/connect\/available$/, "available"],
  [/^\/connect\/messages$/, "messages"],
  [/^\/connect\/messages\/[^/]+$/, "chat"],
  [/^\/connect\/notices$/, "notices"],
  [/^\/connect\/you$/, "you"],
  [/^\/connect\/checks$/, "checks"],
  [/^\/connect\/team$/, "team"],
  [/^\/connect\/cameras$/, "cameras"],
  [/^\/connect\/cameras\/check\/[^/]+$/, "camera-check"],
  [/^\/connect\/orgs$/, "orgs"],
  [/^\/connect\/orgs\/(?!new$)[^/]+$/, "org"],
  [/^\/connect\/referrals\/[^/]+$/, "referral"],
  [/^\/connect\/org$/, "org-home"],
  [/^\/connect\/org\/people$/, "org-people"],
  [/^\/connect\/org\/refer$/, "org-refer"],
  [/^\/connect\/org\/statement$/, "org-bills"],
  [/^\/connect\/org\/you$/, "org-you"],
  [/^\/connect\/follow-ups$/, "follow-ups"],
  [/^\/connect\/visitors\/new$/, "new-visitor"],
  [/^\/connect\/clients\/new$/, "new-client"],
  [/^\/connect\/visitors\/[^/]+$/, "visitor"],
  [/^\/connect\/visitors\/[^/]+\/checks$/, "visitor-checks"],
  [/^\/connect\/clients\/[^/]+$/, "client"],
  [/^\/connect\/family\/(?!new$)[^/]+$/, "person"],
];

/** Which guide belongs to a screen. `part` is set by screens that change without a new address, such as the booking steps. */
export function guideFor(role: Role | null, path: string, part: string): string {
  const name = part || (paths.find(([p]) => p.test(path.replace(/(.)\/$/, "$1")))?.[1] ?? "");
  const own = `${role}:${name}`;
  return own in guides ? own : name in guides ? name : "";
}

/** How a tip is remembered once someone has seen it. */
export const tipId = (screen: string, tip: Tip) => `${screen}.${tip.at}`;
export const allTips = new Set(Object.entries(guides).flatMap(([screen, tips]) => tips.map((x) => tipId(screen, x))));
