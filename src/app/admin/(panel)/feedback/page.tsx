import { headers } from "next/headers";
import { requireAdmin } from "@/lib/admin-auth";
import { listFeedback, listFeedbackLinks } from "@/lib/db";
import { FeedbackBoard } from "../../_components/FeedbackBoard";
import { PageTitle } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function Feedback() {
  await requireAdmin();
  const [notes, links] = await Promise.all([listFeedback(), listFeedbackLinks()]);
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") || /^\d/.test(host) ? "http" : "https");
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || `${proto}://${host}`).replace(/\/$/, "");
  const labels = Object.fromEntries(links.map((l) => [l.token, l.label]));
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle
        title="Client feedback"
        lead="Send a feedback link to your client. They browse the website, press “Add note” and click any spot to leave a comment. Every note appears here: click “Show on page” to jump straight to the spot, then reply or mark it done."
      />
      <FeedbackBoard
        origin={origin}
        links={links}
        notes={notes.map((n) => ({ ...n, link_label: n.link_token ? (labels[n.link_token] ?? null) : null, link_token: null }))}
      />
    </div>
  );
}
