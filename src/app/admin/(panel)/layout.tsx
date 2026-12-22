import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { countOpenFeedback, listEnquiries, storageMode } from "@/lib/db";
import { AdminNav } from "../_components/AdminNav";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const me = await requireAdmin();
  const [fresh, feedback] = await Promise.all([listEnquiries().then((l) => l.filter((e) => e.status === "new").length), countOpenFeedback()]);
  const items = [
    { href: "/admin", label: "Dashboard", icon: "home" },
    { href: "/admin/content", label: "Website content", icon: "pen" },
    { href: "/admin/requests", label: "Requests & bookings", icon: "inbox", badge: fresh },
    { href: "/admin/feedback", label: "Client feedback", icon: "pin", badge: feedback },
    { href: "/admin/payments", label: "Payments", icon: "card" },
    ...(me.role === "owner" ? [{ href: "/admin/plans", label: "Plans & prices", icon: "tag" }] : []),
    { href: "/admin/media", label: "Photos & videos", icon: "image" },
    { href: "/admin/signature", label: "My signature", icon: "sign" },
    ...(me.role === "owner"
      ? [
          { href: "/admin/users", label: "Team logins", icon: "people" },
          { href: "/admin/privacy", label: "Privacy & backups", icon: "shield" },
        ]
      : []),
  ];
  return (
    <div className="flex min-h-svh flex-col bg-mist lg:flex-row">
      <AdminNav items={items} user={{ name: me.name, role: me.role }} storage={storageMode() === "supabase" ? "Supabase" : "local file"} />
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</div>
    </div>
  );
}
