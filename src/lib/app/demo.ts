import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { appKeys, fillLocal, newId, type AppUser, type Family, type Message, type Notice, type Org, type Person, type Referral, type Vetting, type Visit } from "./store";
import { blankDetails, blankSettings } from "./org-words";
import { blankVetting } from "./vetting";
import { blankUser } from "./auth";
import { addDays, dayKey, ukTime } from "./time";
import { blankPerson, newVisit } from "./visits";

// Made-up people and visits for trying the app on a computer. See demoMode() in auth.ts.

export async function seedDemo() {
  await appKeys();
  const user = (role: AppUser["role"], name: string, email: string, more: Partial<AppUser> = {}) => blankUser({ role, name, email, ...more });
  const sarah = user("client", "Sarah Whitlock", "sarah@example.com", { phone: "+44 7700 900123" });
  const daniel = user("client", "Daniel Osei", "daniel@example.com", { phone: "+44 7700 900456" });
  const checked = (how: string, more = {}) => ({ how, on: addDays(dayKey(), -40), note: "", by: "Grace Office", at: new Date(Date.now() - 40 * 86400_000).toISOString(), ...more });
  const approved = (u: AppUser, work_until: string | null = null): Vetting => ({ ...blankVetting(u.id), status: "approved", work_until, rev: 1, checks: { identity: checked("Passport"), work: checked("Share code on GOV.UK", work_until ? { until: work_until } : {}), dbs: checked("Enhanced"), references: checked("By phone"), training: checked("With us") }, log: [{ at: checked("").at, by: "Grace Office", what: "Approved" }] });
  const checks = ["ID checked", "DBS checked", "References checked", "Safeguarding trained"];
  const amara = user("staff", "Amara Bello", "amara@example.com", {
    phone: "+44 7700 900201",
    profile: { about: "I love a good story and a strong cup of tea. I looked after my own gran for years, so I know how much a friendly visit can mean.", interests: ["Baking", "Gospel music", "Crosswords"], languages: ["English", "Yoruba"], checks: [...checks, "Dementia aware"], days: [1, 2, 3, 4, 5, 6, 7] },
  });
  const tom = user("staff", "Tom Fletcher", "tom@example.com", {
    phone: "+44 7700 900202",
    profile: { about: "Retired teacher, keen gardener and patient with technology. Happy to help with a phone, a tablet or the roses.", interests: ["Gardening", "History", "Chess"], languages: ["English"], checks, days: [1, 2, 3, 4, 5, 6, 7] },
  });
  const priya = user("staff", "Priya Nair", "priya@example.com", {
    phone: "+44 7700 900203",
    profile: { about: "Calm, cheerful and always up for a walk round the park.", interests: ["Walking", "Old films", "Knitting"], languages: ["English", "Hindi", "Malayalam"], checks: [...checks, "First aid trained"], days: [1, 2, 4, 5] },
  });
  const office = user("office", "Grace Office", "office@example.com");
  const council: Org = { id: newId(), name: "Example Council", kind: "council", active: true, settings: { ...blankSettings(addDays(dayKey(), -60)), rates: { 30: 1400, 60: 2400 }, contact_name: "Alex Morgan" }, paid: [], log: [], rev: 1, created_at: new Date(Date.now() - 60 * 86400_000).toISOString() };
  const alex = user("org", "Alex Morgan", "alex@example.com", { org_id: council.id });
  const ivy: Referral = { id: newId(), ref: "REF-1VY001", org_id: council.id, person_id: null, status: "new", details: { ...blankDetails, name: "Ivy Lockwood", address_line: "8 Chapel Street", town: "Dudley", postcode: "DY1 3DB", group: "Older adult", wish: "Once a week", own_ref: "EC-1131", reason: "Recently bereaved and rarely leaves home." }, agreement: { by: "person", other: "", asked_by: "Alex Morgan", asked_on: addDays(dayKey(), -2), how: "By phone", share: true, wellbeing: true }, reason: "", log: [], rev: 1, created_by: alex.id, created_at: new Date(Date.now() - 86400_000).toISOString() };

  const { default: sharp } = await import("sharp"); // comes with Next.js
  const photo = async (kind: "u" | "p", id: string, file: string, box: { left: number; top: number; width: number; height: number }) => {
    const name = `${kind}_${id}_${"0".repeat(16)}.jpg`;
    const dir = path.join(process.cwd(), ".data", "connect-photos");
    await fs.mkdir(dir, { recursive: true });
    await sharp(path.join(process.cwd(), "public", "images", file)).extract(box).jpeg({ quality: 86 }).toFile(path.join(dir, name));
    return name;
  };
  const home = { address_line: "12 Rosemary Close", town: "Stourbridge", postcode: "DY8 1AA", lat: 52.45713, lng: -2.147645 };
  const margaret = blankPerson({ owner_id: sarah.id, name: "Margaret Whitlock", relationship: "Mum", ...home, phone: "+44 1384 496 0123", likes: "Tea with two sugars, Radio 4, and talking about her garden.", good_to_know: "A little hard of hearing on the left side. Please speak clearly.", entry_notes: "Ring the bell and give her a minute. The side gate sticks.", emergency_name: "Sarah (daughter)", emergency_phone: "+44 7700 900123" });
  const george = blankPerson({ owner_id: sarah.id, name: "George Whitlock", relationship: "Grandparent", ...home, address_line: "3 Mill Lane", likes: "Chess, cricket, and a slow walk to the paper shop." });
  const robert = blankPerson({ owner_id: daniel.id, name: "Robert Osei", relationship: "Dad", address_line: "40 Park Road", town: "Dudley", postcode: "DY1 3DB", lat: 52.519907, lng: -2.106812, likes: "Football and highlife music." });
  margaret.photo = await photo("p", margaret.id, "trust-and-safeguarding.jpg", { left: 690, top: 130, width: 600, height: 780 });
  george.photo = await photo("p", george.id, "smiling-client-at-home.jpg", { left: 330, top: 60, width: 760, height: 980 });
  amara.photo = await photo("u", amara.id, "staff-careers.jpg", { left: 370, top: 20, width: 330, height: 400 });
  tom.photo = await photo("u", tom.id, "staff-careers.jpg", { left: 770, top: 0, width: 330, height: 400 });
  priya.photo = await photo("u", priya.id, "you-cant-always-be-there-we-can-doorstep.jpg", { left: 800, top: 40, width: 340, height: 400 });

  const today = dayKey();
  const at = (days: number, time: string) => ukTime(addDays(today, days), time).toISOString();
  const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  const tasks = (labels: string[], done = 0) => labels.map((label, i) => ({ label, done_at: i < done ? minsAgo(20 - i * 6) : null }));
  const visit = (v: Parameters<typeof newVisit>[0]) => newVisit(v);
  const done = (person: Person, staff: AppUser, days: number, time: string, minutes: number, mood: string, note: string, rating: number | null, ok = true): Visit => {
    const start = at(days, time);
    const end = new Date(Date.parse(start) + minutes * 60_000).toISOString();
    return visit({ person_id: person.id, booked_by: person.owner_id, staff_id: staff.id, minutes, starts_at: start, status: "finished", tasks: ["A chat and a cup of tea", "Check all is well at home"].map((label) => ({ label, done_at: end })), times: { requested: at(days - 3, "09:00"), confirmed: at(days - 2, "09:00"), on_way: start, arrived: start, finished: end }, place: { near: true, metres: 24 }, update: { mood, note, photos: [], private_note: "", concern: false }, update_ok_at: ok ? end : null, rating });
  };
  const live = new Date(Date.now() - 24 * 60_000).toISOString();
  const all: Visit[] = [
    visit({ person_id: margaret.id, booked_by: sarah.id, staff_id: amara.id, minutes: 60, starts_at: live, status: "arrived", tasks: tasks(["A chat and a cup of tea", "Check all is well at home", "A short walk together", "Water the plants"], 2), ask: "Could you ask if she’d like to call me on Sunday?", times: { requested: at(-4, "10:00"), confirmed: at(-3, "10:00"), on_way: minsAgo(41), arrived: minsAgo(24) }, place: { near: true, metres: 18 } }),
    visit({ person_id: george.id, booked_by: sarah.id, staff_id: tom.id, minutes: 60, starts_at: at(2, "10:00"), status: "confirmed", tasks: tasks(["Read or play a game", "A short walk together"]), times: { requested: at(-2, "10:00"), confirmed: at(-1, "10:00") } }),
    visit({ person_id: margaret.id, booked_by: sarah.id, staff_id: amara.id, minutes: 60, starts_at: at(4, "11:00"), status: "confirmed", tasks: tasks(["A chat and a cup of tea", "Help with a phone or tablet"]), times: { requested: at(-1, "10:00"), confirmed: at(0, "08:00") } }),
    visit({ person_id: george.id, booked_by: sarah.id, want_staff_id: tom.id, minutes: 90, starts_at: at(6, "14:00"), tasks: tasks(["A short walk together", "Pick up a few shopping bits"]) }),
    visit({ person_id: robert.id, booked_by: daniel.id, staff_id: amara.id, minutes: 60, starts_at: at(1, "09:30"), status: "confirmed", tasks: tasks(["A chat and a cup of tea", "Read or play a game"]), times: { requested: at(-2, "10:00"), confirmed: at(-1, "10:00") } }),
    visit({ person_id: robert.id, booked_by: daniel.id, minutes: 30, starts_at: at(3, "15:00"), tasks: tasks(["Check all is well at home"]) }),
    done(margaret, amara, -3, "11:00", 60, "great", "Margaret was in lovely form today. We had tea in the kitchen and she showed me the first snowdrops in the garden. She ate a good lunch and is looking forward to Sunday.", null),
    done(george, tom, -5, "10:00", 60, "good", "George beat me at chess, twice. We walked to the paper shop and back and he was chatty the whole way.", 5),
    done(margaret, amara, -10, "11:00", 60, "good", "A relaxed hour. We sorted the photos on her tablet so she can see the grandchildren.", 5),
    done(robert, amara, -6, "09:30", 60, "okay", "Robert was a little tired but enjoyed the music.", 4),
    done(robert, tom, -1, "15:00", 60, "good", "We watched the match highlights together and Robert made us both a sandwich.", null, false),
  ];
  const msg = (person: Person, from: AppUser, text: string, mins: number): Message => ({ id: newId(), person_id: person.id, from_id: from.id, text, created_at: minsAgo(mins) });
  const note = (u: AppUser, title: string, body: string, icon: string, mins: number, url: string): Notice => ({ id: newId(), user_id: u.id, title, body, icon, url, read_at: null, created_at: minsAgo(mins) });
  const shared: Family = { id: newId(), person_id: margaret.id, email: "james@example.com", name: "James (brother)", can_book: false, created_at: minsAgo(5000) };
  await fillLocal({
    app_users: [sarah, daniel, amara, tom, priya, office, alex],
    app_orgs: [council],
    app_referrals: [ivy],
    app_vetting: [approved(amara), approved(tom), approved(priya, addDays(dayKey(), 20))],
    app_people: [margaret, george, robert],
    app_family: [shared],
    app_visits: all,
    app_messages: [
      msg(margaret, sarah, "Hi Amara, Mum said she’d like to go into the garden if it’s dry.", 190),
      msg(margaret, amara, "Lovely idea, I’ll bring my wellies!", 170),
      msg(margaret, amara, "Just arrived. The kettle is on.", 22),
    ],
    app_notices: [
      note(sarah, "Amara is with Margaret", "The visit has started. You can follow along in the app.", "door", 24, `/connect/visits/${all[0].id}`),
      note(sarah, "Tom is confirmed for George", "Your visit is all set.", "tick", 1500, `/connect/visits/${all[1].id}`),
      note(office, "A visit update is ready to check", "Tom has finished with Robert.", "heartCheck", 300, `/connect/visits/${all[10].id}`),
      note(amara, "New visit for you", "Robert, tomorrow at 09:30.", "calendarHeart", 900, `/connect/visits/${all[4].id}`),
    ],
  });
}
