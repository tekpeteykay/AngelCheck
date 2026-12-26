import type { Metadata } from "next";
import { Live } from "@/components/app/client";
import { FollowUpCard } from "@/components/app/FollowUp";
import { Empty, Heading, Top } from "@/components/app/kit";
import { requireUser } from "@/lib/app/auth";
import { closedFollowUps, openFollowUps, viewFollowUps } from "@/lib/app/followups";

export const metadata: Metadata = { title: "Follow-ups" };

/** Office: every worry, unanswered door, call for help and overdue visit, and what was done about it. */
export default async function FollowUps() {
  const me = await requireUser("office");
  const [open, closed] = await Promise.all([openFollowUps(), closedFollowUps()]);
  const all = await viewFollowUps([...open, ...closed], me);
  // Ones nobody has taken come first.
  const now = all.filter((f) => f.status !== "closed").sort((a, b) => Number(b.status === "open") - Number(a.status === "open"));
  const past = all.filter((f) => f.status === "closed");
  return (
    <main className="cx-page cx-page-wide">
      <Live every={20} />
      <Top title="Follow-ups" back="/connect" />
      <div className="cx-in space-y-7">
        {now.length ? <div className="cx-many items-start space-y-3">{now.map((f) => <FollowUpCard key={f.id} f={f} link />)}</div> : <Empty icon="heartCheck" title="Nothing to follow up" text="Worries, unanswered doors, calls for help and overdue visits show here until someone deals with them." />}
        {past.length ? <section><Heading>Dealt with</Heading><div className="cx-many items-start space-y-3">{past.map((f) => <FollowUpCard key={f.id} f={f} link />)}</div></section> : null}
      </div>
    </main>
  );
}
