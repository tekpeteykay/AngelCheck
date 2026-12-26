import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAdminUserByEmail, storageMode } from "../db";
import { sendAppCode } from "../email";
import type { Lang } from "../i18n/config";
import { chosenLang, phoneLang } from "../i18n/phone";
import { say, type T } from "../i18n/translate";
import { verifyTotp } from "../totp";
import { langOf, tFor } from "./language";
import { appKeys, appReady, codes, countCodeTry, localIsEmpty, newId, now, users, type AppUser, type Role } from "./store";

/**
 * Signing in to the app: type your email, get a 6-digit code, done. No password to forget.
 * (A link in the email would open the browser instead of the installed app, so it has to be a code.)
 * - Families: anyone can sign in; they only ever see the people they added or were invited to.
 * - Visitors: the office adds them first, in the app or in Admin > Team. They get a join link by email.
 * - Office: anyone with an active login in the website admin, with the same email, and anyone an owner invited
 *   as office in Admin > Team (they can't open the website admin).
 * - Organisations: the office adds them on the organisation's page.
 */

const COOKIE = "ac_connect";
const DAYS: Record<Role, number> = { client: 180, staff: 90, office: 30, org: 30 };
const CODE_MINUTES = 15;
const MAX_TRIES = 5;

async function sign(value: string) {
  return crypto.createHmac("sha256", (await appKeys()).session).update(value).digest("hex");
}
const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export async function sendCode(email: string): Promise<{ sent: boolean; code?: string }> {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await codes.put({ id: email, code_hash: await sign(`code.${email}.${code}`), tries: 0, expires_at: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString() });
  const sent = await sendAppCode(email, code, CODE_MINUTES, await tFor(await phoneLang()));
  // On a developer's computer there is no email, so the screen shows the code instead.
  return demoMode() ? { sent: true, code } : { sent };
}

export type SignIn = { ok: true; isNew: boolean } | { ok: false; error: string } | { ok: false; needsApp: string };

export async function checkCode(email: string, code: string): Promise<SignIn> {
  const wrong = { ok: false as const, error: say("That code isn’t right. Please check it and try again.") };
  const old = { ok: false as const, error: say("That code has run out. Please ask for a new one.") };
  const row = await codes.get(email);
  if (!row || Date.parse(row.expires_at) < Date.now()) return old;
  if ((await countCodeTry(email)) > MAX_TRIES) return old;
  if (!same(row.code_hash, await sign(`code.${email}.${code}`))) return wrong;
  await codes.remove({ eq: { id: email } });
  const admin = await getAdminUserByEmail(email);
  if (admin?.active && admin.totp_enabled && admin.totp_secret) {
    const until = Date.now() + 10 * 60_000;
    return { ok: false, needsApp: `${until}.${await sign(`totp.${email}.${until}`)}` };
  }
  return enter(email);
}

/** Second step for office logins that use an authenticator app. */
export async function checkAuthenticator(email: string, ticket: string, code: string): Promise<SignIn> {
  const [until, sig] = ticket.split(".");
  if (!sig || Number(until) < Date.now() || !same(sig, await sign(`totp.${email}.${until}`))) return { ok: false, error: say("Please start again with your email.") };
  const admin = await getAdminUserByEmail(email);
  if (!admin?.active || !admin.totp_secret || !verifyTotp(admin.totp_secret, code)) return { ok: false, error: say("That code isn’t right. Open your authenticator app and use the newest code.") };
  return enter(email);
}

async function enter(email: string): Promise<SignIn> {
  const admin = await getAdminUserByEmail(email);
  let user = await users.first({ eq: { email } });
  if (user && !user.active) return { ok: false, error: say("This account is switched off. Please contact the AngelCheck team.") };
  const isNew = !user;
  if (!user) {
    user = await users.insert(blankUser({ email, name: admin?.active ? admin.name : "", role: admin?.active ? "office" : "client" }));
  } else if (admin?.active && user.role !== "office") {
    await users.update(user.id, { role: "office" });
    user = { ...user, role: "office" };
  } else if (user.role === "office" && !admin?.active && !user.prefs.office) {
    return { ok: false, error: say("This account is switched off. Please contact the AngelCheck team.") };
  }
  // Signing in with a code proves it's them, so an unused join link is no longer needed.
  if (user.prefs.invite) user = { ...user, prefs: { ...user.prefs, invite: undefined } };
  await users.update(user.id, { prefs: await withLang(user.prefs) });
  await startSession(user);
  return { ok: true, isNew: isNew || !user.name };
}

/** A language chosen on the sign-in screen goes with them to their other phones. */
export async function withLang(prefs: AppUser["prefs"]): Promise<AppUser["prefs"]> {
  return { ...prefs, lang: (await chosenLang()) ?? prefs.lang, shown: await phoneLang() };
}

// ---------- join links ----------
/** The link for someone's invite. It is worked out from the app's secret, so the database alone is not enough to make one. */
export const joinToken = async (u: AppUser) => `${u.id}.${await sign(`join.${u.id}.${u.prefs.invite?.key}`)}`;

/** Who a join link belongs to, or null if it was used, taken back, ran out or was never real. */
export async function readJoinToken(token: string): Promise<AppUser | null> {
  const [id, sig] = token.split(".");
  if (!id || !sig) return null;
  const user = await users.get(id);
  const invite = user?.prefs.invite;
  if (!user?.active || !invite || Date.parse(invite.until) < Date.now() || !same(token, await joinToken(user))) return null;
  // Someone with a website login signs in with a code (and their authenticator app), never with a link.
  if ((await getAdminUserByEmail(user.email))?.active) return null;
  return user;
}

export const blankUser = (u: Pick<AppUser, "email" | "name" | "role"> & Partial<AppUser>): AppUser => ({
  id: newId(),
  phone: null,
  photo: null,
  profile: {},
  prefs: {},
  active: true,
  session_version: 1,
  created_at: now(),
  last_seen_at: null,
  ...u,
});

export async function startSession(user: AppUser) {
  const body = `${user.id}.${user.session_version}.${Date.now()}`;
  (await cookies()).set(COOKIE, `${body}.${await sign(`session.${body}`)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !demoMode(),
    path: "/connect",
    maxAge: DAYS[user.role] * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete({ name: COOKIE, path: "/connect" });
}

/** The person using the app, or null. Checked against the database each time, so switching someone off works at once. */
export const getUser = cache(async (): Promise<AppUser | null> => {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return null;
  const [id, version, issued, sig] = v.split(".");
  if (!sig || !same(sig, await sign(`session.${id}.${version}.${issued}`))) return null;
  const user = await users.get(id);
  if (!user || !user.active || String(user.session_version) !== version) return null;
  if (Date.now() - Number(issued) > DAYS[user.role] * 86400_000) return null;
  if (user.role === "office" && !user.prefs.office && !(demoMode() || (await getAdminUserByEmail(user.email))?.active)) return null;
  if (!user.last_seen_at || Date.now() - Date.parse(user.last_seen_at) > 10 * 60_000) {
    const shown = await phoneLang();
    const prefs = shown === user.prefs.shown ? user.prefs : { ...user.prefs, shown };
    await users.update(user.id, { last_seen_at: now(), ...(prefs === user.prefs ? {} : { prefs }) });
    return { ...user, prefs };
  }
  return user;
});

/** The language of the screen: what they chose, or their phone's if it is one of ours. The office's is always English. */
export const getAppLang = cache(async (): Promise<Lang> => {
  const phone = await phoneLang();
  const me = await getUser().catch(() => null); // the page itself deals with a database that is down
  return me ? langOf({ ...me, prefs: { lang: me.prefs.lang, shown: phone } }) : phone;
});
export const getAppT = cache(async (): Promise<T> => tFor(await getAppLang()));

/** For the few things under "You" that are the same for everyone. */
export const everyone: Role[] = ["client", "staff", "office", "org"];

export async function requireUser(...roles: Role[]): Promise<AppUser> {
  const user = await getUser();
  if (!user) redirect("/connect/sign-in");
  if (!user.name) redirect("/connect/hello");
  // Organisations have screens of their own, so everything else has to name them before they get in.
  if (user.role === "org" && !roles.includes("org")) redirect("/connect/org");
  if (roles.length && !roles.includes(user.role)) redirect("/connect");
  return user;
}

/**
 * Sample families, visitors and visits to try the app with. Only on a computer without the real
 * database, so it can never be switched on for the live site by accident.
 */
export const demoMode = () => storageMode() === "local" && !process.env.VERCEL && (process.env.NODE_ENV !== "production" || process.env.CONNECT_DEMO === "1");

let seeding: Promise<void> | undefined;
async function seedOnce() {
  if (await localIsEmpty()) await (await import("./demo")).seedDemo();
}

export async function prepare(): Promise<boolean> {
  if (!(await appReady())) return false;
  if (demoMode()) await (seeding ??= seedOnce());
  return true;
}

/** A screen's name, in the reader's language. */
export const titled = async (title: string) => ({ title: (await getAppT())(title) });
