import type { Metadata } from "next";
import { PasswordInput } from "@/components/PasswordInput";
import Link from "next/link";
import { readResetToken, resetTokenMatches } from "@/lib/admin-auth";
import { getAdminUser } from "@/lib/db";
import { completePasswordReset } from "../actions";
import { AuthCard } from "../_components/AuthCard";
import { param } from "../_components/bits";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function Reset({ searchParams }: PageProps<"/admin/reset">) {
  const sp = await searchParams;
  const token = param(sp.token) ?? "";
  const t = param(sp.invalid) ? null : readResetToken(token);
  const user = t ? await getAdminUser(t.id) : null;
  const valid = !!t && !!user && user.active && resetTokenMatches(t, user.password_hash);
  return (
    <AuthCard title="Choose a new password">
      {!valid ? (
        <p className="mt-5 rounded-2xl bg-[#fde3e3] p-4 text-[14.5px] text-[#9b1c1f]">This link has expired or was already used. Please ask for a new one.</p>
      ) : (
        <form action={completePasswordReset} className="mt-6 space-y-4">
          <input type="hidden" name="token" value={token} />
          <div>
            <label htmlFor="password" className="block text-[13.5px] font-semibold text-navy-900">New password</label>
            <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} className="field" wrapClassName="mt-2" />
            <p className="mt-1.5 text-[12.5px] text-navy-900/65">At least 10 characters, with letters and a number.</p>
          </div>
          {param(sp.error) ? <p className="rounded-xl bg-[#fde3e3] px-3 py-2 text-[14px] font-medium text-[#9b1c1f]">{param(sp.error)}</p> : null}
          <button className="h-12 w-full rounded-full bg-navy-800 text-[15px] font-semibold text-white hover:bg-navy-700">Save new password</button>
        </form>
      )}
      <Link href={valid ? "/admin/login" : "/admin/forgot"} className="mt-5 inline-block text-[14px] font-semibold text-navy-700 underline">
        {valid ? "Back to sign in" : "Get a new link"}
      </Link>
    </AuthCard>
  );
}
