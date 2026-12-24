import type { Metadata } from "next";
import { PasswordInput } from "@/components/PasswordInput";
import Link from "next/link";
import { redirect } from "next/navigation";
import { adminConfigured, getAdminSession } from "@/lib/admin-auth";
import { login } from "../actions";
import { param } from "../_components/bits";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const sp = await searchParams;
  if (await getAdminSession()) redirect("/admin");
  const error = param(sp.error);
  return (
    <div className="flex min-h-svh items-center justify-center bg-navy-900 p-4">
      <div className="w-full max-w-md rounded-[1.6rem] bg-white p-8 sm:p-10">
        <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-navy-700/70">AngelCheck</p>
        <h1 className="mt-1 text-[28px] font-semibold text-navy-900">Admin sign in</h1>
        {!adminConfigured() ? (
          <div className="mt-6 rounded-2xl bg-mist p-4 text-[14.5px] text-navy-900/80">
            The admin area isn’t switched on yet. Add <code className="rounded bg-white px-1.5">ADMIN_PASSWORD</code> (8+ characters) to the server settings
            (<code className="rounded bg-white px-1.5">.env.local</code> or Vercel → Environment Variables), then restart.
          </div>
        ) : (
          <form action={login} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-[13.5px] font-semibold text-navy-900">Email</label>
              <input id="email" name="email" autoComplete="username" required className="field mt-2" placeholder="you@angelcheck.org" />
            </div>
            <div>
              <label htmlFor="password" className="block text-[13.5px] font-semibold text-navy-900">Password</label>
              <PasswordInput id="password" name="password" autoComplete="current-password" required className="field" wrapClassName="mt-2" />
            </div>
            <div>
              <label htmlFor="code" className="block text-[13.5px] font-semibold text-navy-900">
                Authenticator code <span className="font-normal text-navy-900/65">(only if you use two-step login)</span>
              </label>
              <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} className="field mt-2" />
            </div>
            {param(sp.reset) ? <p className="rounded-xl bg-lime-300 px-3 py-2 text-[14px] font-medium text-navy-900">Password changed. Please sign in.</p> : null}
            {error ? (
              <p className="rounded-xl bg-[#fde3e3] px-3 py-2 text-[14px] font-medium text-[#9b1c1f]">
                {error === "wait"
                  ? "Too many attempts. Please wait 15 minutes and try again."
                  : error === "need-code"
                    ? "Please enter the 6-digit code from your authenticator app."
                    : error === "code"
                      ? "That code didn’t match. Try the newest code in your app."
                      : error === "master-off"
                        ? "The master password is turned off because an owner uses two-step login. Sign in with your own login."
                        : "That email and password don’t match."}
              </p>
            ) : null}
            <button className="h-12 w-full rounded-full bg-navy-800 text-[15px] font-semibold text-white hover:bg-navy-700">Sign in</button>
            <Link href="/admin/forgot" className="block text-center text-[14px] font-semibold text-navy-700 underline">Forgot your password?</Link>
            <p className="text-[12.5px] leading-relaxed text-navy-900/65">
              First time? The site owner signs in with the email <strong>owner</strong> and the master password, then creates a login for each person under “Website logins”.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
