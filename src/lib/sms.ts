import "server-only";
import { rateLimited } from "./spam";

/**
 * Text messages to the office, for urgent alerts only. Sent through Twilio, and off until its three keys are set in Vercel.
 * Every text costs money, so there is a limit for each day.
 */
const A_DAY = 60;

export const smsConfigured = () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);

/** Never throws: an alert must still go out by email and pop-up when a text can't. */
export async function sendSms(to: string[], text: string): Promise<void> {
  if (!smsConfigured()) return;
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  await Promise.all(
    to.map(async (number) => {
      try {
        if (await rateLimited("office", A_DAY, 86400_000, "sms")) return console.error("[sms] daily limit reached");
        const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
          method: "POST",
          headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}` },
          body: new URLSearchParams({ To: number.replace(/[^\d+]/g, ""), From: process.env.TWILIO_FROM!, Body: text }),
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) console.error("[sms] not sent", res.status, await res.text());
      } catch (e) {
        console.error("[sms] failed", e);
      }
    }),
  );
}
