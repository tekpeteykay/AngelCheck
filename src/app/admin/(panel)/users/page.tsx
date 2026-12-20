import { requireAdmin } from "@/lib/admin-auth";
import { listAdminUsers } from "@/lib/db";
import { createUser, removeUser, resetUserPassword, resetUserTwoStep, updateUser } from "../../actions";
import { Notice, PageTitle, card, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function Users({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireAdmin("owner");
  const sp = await searchParams;
  const users = await listAdminUsers();
  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="Team logins" lead="Give each person their own login. Editors can change website content, images and requests. Owners can also manage prices and logins." />
      {param(sp.saved) ? <Notice>{param(sp.saved)}</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}

      <form action={createUser} className={`${card} grid gap-3 md:grid-cols-2`}>
        <h2 className="text-[18px] font-semibold text-navy-900 md:col-span-2">Add a login</h2>
        <label className="text-[13px] font-semibold text-navy-900">Name<input name="name" required className="field mt-1.5 !py-2.5" /></label>
        <label className="text-[13px] font-semibold text-navy-900">Email<input name="email" type="email" required className="field mt-1.5 !py-2.5" /></label>
        <label className="text-[13px] font-semibold text-navy-900">Starting password<input name="password" type="text" autoComplete="off" required minLength={10} className="field mt-1.5 !py-2.5" /><span className="mt-1 block font-normal text-navy-900/65">10+ characters with a number. They can change it under My account.</span></label>
        <label className="text-[13px] font-semibold text-navy-900">Access
          <select name="role" defaultValue="editor" className="field mt-1.5 !py-2.5">
            <option value="editor">Editor: content, images and requests</option>
            <option value="owner">Owner: everything, including logins</option>
          </select>
        </label>
        <div className="md:col-span-2"><button className="rounded-full bg-lime-500 px-6 py-3 text-[14px] font-semibold text-navy-900">Create login</button></div>
      </form>

      <div className="mt-6 space-y-3">
        {users.length === 0 ? <p className="text-navy-900/70">No team logins yet.</p> : null}
        {users.map((u) => (
          <div key={u.id} className={`${card} ${u.active ? "" : "opacity-70"}`}>
            <form action={updateUser} className="grid items-end gap-3 md:grid-cols-[1.2fr_1.3fr_1fr_auto_auto]">
              <input type="hidden" name="id" value={u.id} />
              <label className="text-[12.5px] font-semibold text-navy-900">Name<input name="name" defaultValue={u.name} className="field mt-1 !py-2" /></label>
              <p className="text-[14px] text-navy-900/70"><span className="block text-[12.5px] font-semibold text-navy-900">Email</span>{u.email}<span className="block text-[12px] text-navy-900/65">{u.last_login_at ? `Last signed in ${new Date(u.last_login_at).toLocaleString("en-GB")}` : "Never signed in"}</span><span className={`block text-[12px] font-semibold ${u.totp_enabled ? "text-navy-800" : "text-navy-900/65"}`}>{u.totp_enabled ? "Two-step login on" : "Two-step login off"}</span></p>
              <label className="text-[12.5px] font-semibold text-navy-900">Access
                <select name="role" defaultValue={u.role} className="field mt-1 !py-2"><option value="editor">Editor</option><option value="owner">Owner</option></select>
              </label>
              <label className="flex items-center gap-2 pb-2.5 text-[13px]"><input type="checkbox" name="active" defaultChecked={u.active} className="h-4 w-4" /> Active</label>
              <button className="rounded-full bg-navy-800 px-4 py-2.5 text-[13px] font-semibold text-white">Save</button>
            </form>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-navy-900/8 pt-3">
              <form action={resetUserPassword} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={u.id} />
                <input name="password" placeholder="New password" autoComplete="off" minLength={10} required className="field !w-56 !py-2" aria-label={`New password for ${u.name}`} />
                <button className="rounded-full bg-mist px-4 py-2 text-[13px] font-semibold text-navy-900">Set password</button>
              </form>
              {u.totp_enabled ? (
                <form action={resetUserTwoStep}>
                  <input type="hidden" name="id" value={u.id} />
                  <button className="rounded-full bg-mist px-4 py-2 text-[13px] font-semibold text-navy-900" title="If they lost their phone">Turn off their two-step login</button>
                </form>
              ) : null}
              {u.id !== me.id ? (
                <details className="ml-auto">
                  <summary className="cursor-pointer list-none rounded-full px-4 py-2 text-[13px] text-navy-900/70 hover:text-[#b42318]">Delete login…</summary>
                  <form action={removeUser} className="mt-2 flex items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <span className="text-[13px]">Delete {u.name}’s login?</span>
                    <button className="rounded-full bg-[#b42318] px-4 py-2 text-[13px] font-semibold text-white">Yes, delete</button>
                  </form>
                </details>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
