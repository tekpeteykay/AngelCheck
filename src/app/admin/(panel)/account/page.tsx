import { requireAdmin } from "@/lib/admin-auth";
import { changeMyPassword } from "../../actions";
import { Notice, PageTitle, card, param } from "../../_components/bits";

export default async function Account({ searchParams }: PageProps<"/admin/account">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="My account" lead={`${me.name} · ${me.email} · ${me.role}`} />
      {param(sp.saved) ? <Notice>Password changed.</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}
      {me.master ? (
        <div className={card}>
          <p className="text-[15px] text-navy-900/75">You’re signed in with the master owner password. It can only be changed in the server settings (ADMIN_PASSWORD). Create a named login for day-to-day use under Team logins.</p>
        </div>
      ) : (
        <form action={changeMyPassword} className={`${card} space-y-4`}>
          <label className="block text-[13px] font-semibold text-navy-900">Current password<input name="current" type="password" autoComplete="current-password" required className="field mt-1.5" /></label>
          <label className="block text-[13px] font-semibold text-navy-900">New password<input name="password" type="password" autoComplete="new-password" required minLength={10} className="field mt-1.5" /></label>
          <p className="text-[12.5px] text-navy-900/55">At least 10 characters, with letters and a number.</p>
          <button className="rounded-full bg-navy-800 px-6 py-3 text-[14px] font-semibold text-white">Change password</button>
        </form>
      )}
    </div>
  );
}
