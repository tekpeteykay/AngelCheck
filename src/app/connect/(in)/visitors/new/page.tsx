import type { Metadata } from "next";
import { Top } from "@/components/app/kit";
import { VisitorForm } from "@/components/app/VisitorForm";
import { requireUser } from "@/lib/app/auth";

export const metadata: Metadata = { title: "Add a visitor" };

export default async function NewVisitor() {
  await requireUser("office");
  return <main className="cx-page"><Top title="Add a visitor" back="/connect/team" /><VisitorForm office /></main>;
}
