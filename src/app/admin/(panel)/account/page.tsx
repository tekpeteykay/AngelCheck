import QRCode from "qrcode";
import { PasswordInput } from "@/components/PasswordInput";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminUser } from "@/lib/db";
import { totpUri } from "@/lib/totp";
import { changeMyPassword, confirmTwoStep, startTwoStep, turnOffTwoStep } from "../../actions";
import { Notice, PageTitle, btnLime, btnNavy, btnGhost, card, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function Account({ searchParams }: PageProps<"/admin/account">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const user = me.master ? null : await getAdminUser(me.id);
  const setup = !!user?.totp_secret && !user.totp_enabled;
  const qr = setup ? await QRCode.toString(totpUri(user!.totp_secret!, user!.email), { type: "svg", margin: 1, color: { dark: "#0b1a52", light: "#ffffff" } }) : null;
  const saved = param(sp.saved);
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageTitle title="My account" lead={`${me.name} · ${me.email} · ${me.role}`} />
      {saved ? <Notice>{saved === "1" ? "Password changed." : saved}</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}
      {me.master ? (
        <div className={card}>
          <p className="text-[15px] text-navy-900/75">
            You’re signed in with the master owner password. It can only be changed in the server settings (ADMIN_PASSWORD). Create a named login for day-to-day use under Website logins, and turn on
            two-step login there. Once a named owner has two-step login, this master password stops working.
          </p>
        </div>
      ) : (
        <>
          <section className={card}>
            <h2 className="text-[19px] font-semibold text-navy-900">Two-step login</h2>
            {user?.totp_enabled ? (
              <>
                <p className="mt-1 text-[14px] text-navy-900/70">
                  <strong className="text-navy-900">On.</strong> You sign in with your password and a 6-digit code from your authenticator app.
                </p>
                <form action={turnOffTwoStep} className="mt-4 flex flex-wrap items-end gap-2">
                  <label className="text-[13px] font-semibold text-navy-900">
                    Current code to turn it off
                    <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required className="field mt-1.5 !w-40" />
                  </label>
                  <button className={btnGhost}>Turn off</button>
                </form>
              </>
            ) : setup ? (
              <>
                <p className="mt-1 text-[14px] text-navy-900/70">
                  1. Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…) and scan this code. 2. Type the 6-digit code it shows.
                </p>
                <div className="mt-4 flex flex-wrap items-start gap-5">
                  <div className="h-44 w-44 shrink-0 overflow-hidden rounded-xl border border-navy-900/10 bg-white p-1" dangerouslySetInnerHTML={{ __html: qr! }} role="img" aria-label="QR code for your authenticator app" />
                  <div className="min-w-0 flex-1 space-y-3">
                    <p className="text-[12.5px] text-navy-900/70">
                      Can’t scan? Enter this key instead:
                      <span className="mt-1 block break-all font-mono text-[13px] text-navy-900">{user!.totp_secret!.replace(/(.{4})/g, "$1 ").trim()}</span>
                    </p>
                    <form action={confirmTwoStep} className="space-y-2">
                      <label className="block text-[13px] font-semibold text-navy-900">
                        6-digit code
                        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required className="field mt-1.5" />
                      </label>
                      <button className={btnLime}>Turn on two-step login</button>
                    </form>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="mt-1 text-[14px] text-navy-900/70">Protect your login with a code from your phone as well as your password. Strongly recommended for owners.</p>
                <form action={startTwoStep} className="mt-4">
                  <button className={btnNavy}>Set up two-step login</button>
                </form>
              </>
            )}
          </section>
          <form action={changeMyPassword} className={`${card} space-y-4`}>
            <h2 className="text-[19px] font-semibold text-navy-900">Change password</h2>
            <label className="block text-[13px] font-semibold text-navy-900">Current password<PasswordInput name="current" autoComplete="current-password" required className="field" wrapClassName="mt-1.5" /></label>
            <label className="block text-[13px] font-semibold text-navy-900">New password<PasswordInput name="password" autoComplete="new-password" required minLength={10} className="field" wrapClassName="mt-1.5" /></label>
            <p className="text-[12.5px] text-navy-900/65">At least 10 characters, with letters and a number.</p>
            <button className="rounded-full bg-navy-800 px-6 py-3 text-[14px] font-semibold text-white">Change password</button>
          </form>
        </>
      )}
    </div>
  );
}
