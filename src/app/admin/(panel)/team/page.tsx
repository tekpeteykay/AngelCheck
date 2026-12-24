import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { prepare } from "@/lib/app/auth";
import { users, type Vetting } from "@/lib/app/store";
import { isTeam, teamState, type TeamState } from "@/lib/app/team";
import { shortDay } from "@/lib/app/time";
import { vetLabel, vetState, vettingFor } from "@/lib/app/vetting";
import { firstName } from "@/lib/app/words";
import { listAdminUsers } from "@/lib/db";
import { AdminList, type ListRow } from "../../_components/AdminList";
import { InviteForm, MemberEditor } from "../../_components/TeamParts";
import { Notice, PageTitle } from "../../_components/bits";

export const dynamic = "force-dynamic";

const badge: Record<TeamState, { text: string; tone: "lime" | "navy" | "grey" | "red" }> = {
  joined: { text: "Joined", tone: "lime" },
  invited: { text: "Invited", tone: "navy" },
  waiting: { text: "Not signed in yet", tone: "grey" },
  expired: { text: "Invite ran out", tone: "red" },
  off: { text: "Switched off", tone: "red" },
};

const vetBadge = (v: Vetting) => ({ text: vetLabel[vetState(v)], tone: ({ approved: "lime", sent: "navy", collecting: "grey", lapsed: "red", declined: "red" } as const)[vetState(v)] });

/** Everyone who works for AngelCheck. Visitors and office people use the app; only website logins can open this admin. */
export default async function Team() {
  const me = await requireAdmin();
  const owner = me.role === "owner";
  const ready = await prepare();
  const [everyone, logins] = await Promise.all([ready ? users.list({ in: { role: ["staff", "office"] }, order: ["name", "asc"] }) : [], listAdminUsers()]);
  const withLogin = new Set(logins.filter((l) => l.active).map((l) => l.email.toLowerCase()));
  const team = everyone.filter((u) => isTeam(u) && !withLogin.has(u.email));

  const vets = await vettingFor(team.map((u) => u.id));

  const rows: ListRow[] = team.map((u) => {
    const state = teamState(u);
    const role = u.role === "office" ? ("office" as const) : ("staff" as const);
    const seen = state === "joined" && u.last_seen_at ? ` · last in the app ${shortDay(u.last_seen_at)}` : state === "invited" ? ` · link works until ${shortDay(u.prefs.invite!.until)}` : "";
    return {
      id: u.id,
      title: u.name || u.email,
      subtitle: `${u.email}${seen}`,
      group: role === "office" ? "Office" : "Visitors",
      badges: [{ text: role === "office" ? "Office" : "Visitor", tone: "grey" }, state === "joined" && role === "staff" ? vetBadge(vets.get(u.id)!) : badge[state]],
      sort: { name: (u.name || u.email).toLowerCase(), newest: -Date.parse(u.created_at) },
      body:
        role === "office" && !owner ? (
          <p className="text-[14px] text-navy-900/75">Only an owner can change office people.</p>
        ) : (
          <MemberEditor owner={owner} m={{ id: u.id, name: u.name, first: firstName(u.name) || "This person", phone: u.phone ?? "", role, state, vetting: role === "staff" ? { text: vetLabel[vetState(vets.get(u.id)!)], ok: vetState(vets.get(u.id)!) === "approved" } : undefined }} />
        ),
    };
  });
  for (const l of logins.filter((x) => x.active))
    rows.push({
      id: l.id,
      title: l.name || l.email,
      subtitle: l.email,
      group: "Website logins",
      badges: [{ text: l.role === "owner" ? "Owner" : "Editor", tone: "navy" }],
      sort: { name: (l.name || l.email).toLowerCase(), newest: -Date.parse(l.created_at) },
      body: (
        <p className="text-[14px] text-navy-900/75">
          {firstName(l.name) || "This person"} can sign in to this admin, and to the app as the office.{" "}
          {owner ? <Link href="/admin/users" className="font-semibold text-navy-700 underline">Change this under Website logins</Link> : "An owner can change this."}
        </p>
      ),
    });

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="Team" lead="Everyone who works with you. Visitors and office people use the AngelCheck Connect app, and can’t open this admin or change the website." />
      {!ready ? <Notice tone="error">The app’s database tables aren’t set up yet, so people can’t be invited. Run migration 0010 in Supabase first.</Notice> : null}
      <AdminList
        rows={rows}
        groups={["Visitors", "Office", "Website logins"]}
        sorts={[{ key: "name", label: "Name A–Z" }, { key: "newest", label: "Newest first" }]}
        searchPlaceholder="Search by name or email…"
        empty="Nobody here yet. Add your first person and they’ll get an email with a link to join."
        add={ready ? { label: "Add a person", body: <InviteForm owner={owner} /> } : undefined}
      />
    </div>
  );
}
