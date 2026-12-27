import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { countOpenFeedback, listEnquiries, storageMode } from "@/lib/db";
import { AdminNav } from "../_components/AdminNav";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const me = await requireAdmin();
  const [fresh, feedback] = await Promise.all([listEnquiries().then((l) => l.filter((e) => e.status === "new").length), countOpenFeedback()]);
  const owner = me.role === "owner";
  const items = [
    { href: "/admin", label: "Dashboard", icon: "home" },
    { href: "/admin/requests", label: "Requests & bookings", icon: "inbox", badge: fresh },
    { href: "/admin/payments", label: "Payments", icon: "card" },
    { href: "/admin/automations", label: "Automations", icon: "loop" },
    { group: "Team", href: "/admin/team", label: "Team", icon: "people" },
    { group: "Team", href: "/admin/hours", label: "Visitor hours", icon: "clock" },
    ...(owner ? [{ group: "Team", href: "/admin/users", label: "Website logins", icon: "key" }] : []),
    { group: "Team", href: "/admin/signature", label: "My signature", icon: "sign" },
    { group: "Website", href: "/admin/content", label: "Website content", icon: "pen" },
    { group: "Website", href: "/admin/media", label: "Photos & videos", icon: "image" },
    ...(owner ? [{ group: "Website", href: "/admin/plans", label: "Plans & prices", icon: "tag" }] : []),
    { group: "Website", href: "/admin/feedback", label: "Client feedback", icon: "pin", badge: feedback },
    ...(owner ? [{ group: "Website", href: "/admin/privacy", label: "Privacy & backups", icon: "shield" }] : []),
  ];
  return (
    <div className="flex min-h-svh flex-col bg-mist lg:flex-row">
      <AdminNav items={items} user={{ name: me.name, role: me.role }} storage={storageMode() === "supabase" ? "Supabase" : "local file"} />
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</div>
    </div>
  );
}
