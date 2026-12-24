import type { Metadata } from "next";
import Link from "next/link";
import { emailConfigured } from "@/lib/email";
import { requestPasswordReset } from "../actions";
import { AuthCard } from "../_components/AuthCard";
import { param } from "../_components/bits";

export const metadata: Metadata = { title: "Reset admin password", robots: { index: false, follow: false } };

export default async function Forgot({ searchParams }: PageProps<"/admin/forgot">) {
  const sp = await searchParams;
  return (
    <AuthCard title="Forgot your password?">
      {param(sp.sent) ? (
        <p className="mt-5 rounded-2xl bg-lime-300 p-4 text-[14.5px] text-navy-900">
          If that email has an admin login, a reset link is on its way. It works for one hour. Check your spam folder if it doesn’t arrive.
        </p>
      ) : !emailConfigured() ? (
        <p className="mt-5 rounded-2xl bg-mist p-4 text-[14.5px] text-navy-900/80">
          Password emails aren’t switched on yet. Ask an owner to set a new password for you under Website logins.
        </p>
      ) : (
        <form action={requestPasswordReset} className="mt-6 space-y-4">
          <p className="text-[14.5px] text-navy-900/65">Enter the email you sign in with and we’ll send you a link to choose a new password.</p>
          <div>
            <label htmlFor="email" className="block text-[13.5px] font-semibold text-navy-900">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" required className="field mt-2" />
          </div>
          <button className="h-12 w-full rounded-full bg-navy-800 text-[15px] font-semibold text-white hover:bg-navy-700">Send reset link</button>
        </form>
      )}
      <Link href="/admin/login" className="mt-5 inline-block text-[14px] font-semibold text-navy-700 underline">Back to sign in</Link>
    </AuthCard>
  );
}
