import "server-only";
import crypto from "crypto";
import { after } from "next/server";
import * as webpush from "web-push";
import { sendAppEmail, sendAppTeamEmail } from "../email";
import type { T } from "../i18n/translate";
import { siteUrl } from "../stripe";
import { langOf, tFor } from "./language";
import { sendSms } from "../sms";
import { appKeys, appSettings, newId, notices, now, pushes, users, type AppUser } from "./store";

/**
 * Tells people about something: always in the app's notification list, as a pop-up on their phone if they
 * switched that on, and by email when it matters. Email wording leaves out private details.
 *
 * Emails are limited (Resend's free plan sends 100 a day, sign-in codes included), so everyday news is
 * "quiet". Only changed or cancelled visits, no answer, worries, invites and money are always emailed.
 */
export type Note = {
  title: string;
  body: string;
  url: string;
  icon?: string;
  /** "yes" = always email, "quiet" = email only people whose phone can't get a pop-up, "no" = never. */
  email?: "yes" | "quiet" | "no";
  button?: string;
  /** Newer pop-ups with the same tag replace older ones. */
  tag?: string;
};

export const pushId = (endpoint: string) => crypto.createHash("sha256").update(endpoint).digest("hex");

/**
 * Sends to everyone listed, each in their own language: `note` is given a `t` for the person it is going to.
 * Returns once the notices are saved; pop-ups and emails go out after the page has answered.
 */
export async function notify(to: (string | null | undefined)[], note: (t: T) => Note) {
  const ids = [...new Set(to.filter((x): x is string => !!x))];
  if (!ids.length) return;
  try {
    const list = await Promise.all(
      (await users.list({ in: { id: ids } })).filter((u) => u.active).map(async (u) => {
        const t = await tFor(langOf(u));
        return { u, t, n: note(t) };
      }),
    );
    await Promise.all(list.map(({ u, n }) => notices.insert({ id: newId(), user_id: u.id, title: n.title, body: n.body, url: n.url, icon: n.icon ?? "bell", read_at: null, created_at: now() })));
    after(() => Promise.all(list.map(({ u, t, n }) => deliver(u, n, t))));
  } catch (e) {
    console.error("[connect] notify failed", e); // a visit must never fail because a message about it did
  }
}

async function deliver(u: AppUser, note: Note, t: T) {
  try {
    const popped = u.prefs.push === false ? 0 : await push(u.id, note);
    const mode = note.email ?? "no";
    if (u.prefs.email === false || mode === "no" || (mode === "quiet" && popped)) return;
    await sendAppEmail({ to: u.email, name: u.name, title: note.title, text: note.body, url: `${siteUrl()}${note.url}`, button: note.button ?? t("Open AngelCheck Connect"), t });
  } catch (e) {
    console.error("[connect] delivery failed", e);
  }
}

/** Returns how many of the person's phones took the pop-up. */
export async function push(userId: string, note: Note): Promise<number> {
  const subs = await pushes.list({ eq: { user_id: userId } });
  if (!subs.length) return 0;
  const k = await appKeys();
  const payload = JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.tag });
  const sent = await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 6 * 3600,
          urgency: "high",
          timeout: 8000,
          vapidDetails: { subject: "mailto:hello@angelcheck.org", publicKey: k.vapidPublic, privateKey: k.vapidPrivate },
        });
        return 1;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await pushes.remove({ eq: { id: s.id } }); // the app was removed from that phone
        else console.error("[connect] push failed", code ?? e);
        return 0;
      }
    }),
  );
  return sent.reduce<number>((a, b) => a + b, 0);
}

/** Everyday office news waits for the daily summary (lib/app/summary.ts), unless the visit is too soon or no summary is set up. */
const canWait = (startsAt?: string) => !!process.env.CRON_SECRET && (!startsAt || Date.parse(startsAt) > Date.now() + 2 * 86400_000);

/** Tells the office. Emails go once to the team addresses set in the website admin, not to each login. */
export async function notifyOffice(note: Omit<Note, "email"> & { email?: "yes" | "no" | "daily"; /** The visit it is about, so news of one in the next two days isn't held back. */ visitAt?: string; /** Urgent, so it also goes as a text message to the numbers under You. */ sms?: boolean }) {
  const office = await users.list({ eq: { role: "office", active: true } });
  await notify(office.map((u) => u.id), () => ({ ...note, email: "no" }));
  if (note.sms) after(async () => sendSms((await appSettings().catch(() => null))?.alertPhones ?? [], `AngelCheck: ${note.title}. ${siteUrl()}${note.url}`));
  if (note.email === "yes" || (note.email === "daily" && !canWait(note.visitAt))) after(() => sendAppTeamEmail({ title: note.title, text: note.body, url: `${siteUrl()}${note.url}` }));
}
