import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { PasswordInput } from "@/components/PasswordInput";
import { listAdminUsers } from "@/lib/db";
import { createUser, removeUser, resetUserPassword, resetUserTwoStep, updateUser } from "../../actions";
import { AdminList } from "../../_components/AdminList";
import { Notice, PageTitle, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function Users({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireAdmin("owner");
  const sp = await searchParams;
  const users = await listAdminUsers();
  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="Website logins" lead={<>For people who change the website. Editors can change content, images and requests. Owners can also manage prices and logins. For visitors and office staff, use <Link href="/admin/team" className="font-semibold text-navy-700 underline">Team</Link> instead.</>} />
      {param(sp.saved) ? <Notice>{param(sp.saved)}</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}

      <AdminList
        rows={users.map((u) => ({
          id: u.id,
          title: u.name || u.email,
          subtitle: `${u.email} · ${u.last_login_at ? `last signed in ${new Date(u.last_login_at).toLocaleDateString("en-GB")}` : "never signed in"}`,
          group: u.role === "owner" ? "Owners" : "Editors",
          badges: [
            { text: u.role === "owner" ? "Owner" : "Editor", tone: u.role === "owner" ? ("navy" as const) : ("grey" as const) },
            ...(u.totp_enabled ? [{ text: "Two-step on", tone: "lime" as const }] : []),
            ...(u.active ? [] : [{ text: "Switched off", tone: "red" as const }]),
          ],
          sort: { name: (u.name || u.email).toLowerCase(), recent: -(u.last_login_at ? Date.parse(u.last_login_at) : 0) },
          body: (
            <div>
              <form action={updateUser} className="grid items-end gap-3 md:grid-cols-[1.4fr_1fr_auto_auto]">
                <input type="hidden" name="id" value={u.id} />
                <label className="text-[12.5px] font-semibold text-navy-900">Name<input name="name" defaultValue={u.name} className="field mt-1 !py-2" /></label>
                <label className="text-[12.5px] font-semibold text-navy-900">Access
                  <select name="role" defaultValue={u.role} className="field mt-1 !py-2"><option value="editor">Editor</option><option value="owner">Owner</option></select>
                </label>
                <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-[13px]"><input type="checkbox" name="active" defaultChecked={u.active} className="h-4 w-4" /> Active</label>
                <button className="cursor-pointer rounded-full bg-navy-800 px-4 py-2.5 text-[13px] font-semibold text-white">Save</button>
              </form>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-navy-900/8 pt-3">
                <form action={resetUserPassword} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={u.id} />
                  <PasswordInput name="password" placeholder="New password" autoComplete="new-password" minLength={10} required className="field !py-2" wrapClassName="w-56" aria-label={`New password for ${u.name}`} />
                  <button className="cursor-pointer rounded-full bg-mist px-4 py-2 text-[13px] font-semibold text-navy-900">Set password</button>
                </form>
                {u.totp_enabled ? (
                  <form action={resetUserTwoStep}>
                    <input type="hidden" name="id" value={u.id} />
                    <button className="cursor-pointer rounded-full bg-mist px-4 py-2 text-[13px] font-semibold text-navy-900" title="If they lost their phone">Turn off their two-step login</button>
                  </form>
                ) : null}
                {u.id !== me.id ? (
                  <details className="ml-auto">
                    <summary className="cursor-pointer list-none rounded-full px-4 py-2 text-[13px] text-navy-900/70 hover:text-[#b42318]">Delete login…</summary>
                    <form action={removeUser} className="mt-2 flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <span className="text-[13px]">Delete {u.name}’s login?</span>
                      <button className="cursor-pointer rounded-full bg-[#b42318] px-4 py-2 text-[13px] font-semibold text-white">Yes, delete</button>
                    </form>
                  </details>
                ) : null}
              </div>
            </div>
          ),
        }))}
        groups={["Owners", "Editors"]}
        sorts={[{ key: "name", label: "Name A–Z" }, { key: "recent", label: "Recently signed in" }]}
        searchPlaceholder="Search by name or email…"
        empty="No website logins yet."
        add={{
          label: "Add a login",
          body: (
            <form action={createUser} className="grid gap-3 md:grid-cols-2">
              <label className="text-[13px] font-semibold text-navy-900">Name<input name="name" required className="field mt-1.5 !py-2.5" /></label>
              <label className="text-[13px] font-semibold text-navy-900">Email<input name="email" type="email" required className="field mt-1.5 !py-2.5" /></label>
              <label className="text-[13px] font-semibold text-navy-900">Starting password<PasswordInput name="password" autoComplete="new-password" required minLength={10} className="field !py-2.5" wrapClassName="mt-1.5" /><span className="mt-1 block font-normal text-navy-900/65">10+ characters with a number. They can change it under My account.</span></label>
              <label className="text-[13px] font-semibold text-navy-900">Access
                <select name="role" defaultValue="editor" className="field mt-1.5 !py-2.5">
                  <option value="editor">Editor: content, images and requests</option>
                  <option value="owner">Owner: everything, including logins</option>
                </select>
              </label>
              <div className="md:col-span-2"><button className="cursor-pointer rounded-full bg-lime-500 px-6 py-3 text-[14px] font-semibold text-navy-900">Create login</button></div>
            </form>
          ),
        }}
      />
    </div>
  );
}
