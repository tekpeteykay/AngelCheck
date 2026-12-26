import { NewPerson } from "@/components/app/PersonForm";
import { Top } from "@/components/app/kit";
import { getAppT, requireUser, titled } from "@/lib/app/auth";
import { users } from "@/lib/app/store";
import { knownAbout } from "@/lib/app/visits";
import { say } from "@/lib/i18n/translate";

export const generateMetadata = () => titled(say("Add someone"));

export default async function NewPersonPage({ searchParams }: PageProps<"/connect/family/new">) {
  const t = await getAppT();
  const me = await requireUser("client", "office");
  const sp = await searchParams;
  const owner = me.role === "office" && typeof sp.owner === "string" ? await users.get(sp.owner) : null;
  return (
    <main className="cx-page">
      <Top title={owner ? `Who is ${owner.name} booking for?` : t("Tell us about them")} back={me.role === "office" ? "/connect/team" : "/connect"} />
      <NewPerson draft={`app-person:${me.id}${owner ? `:${owner.id}` : ""}`} owner={owner?.id} next={sp.next === "book" || me.role === "office" ? "book" : ""} known={await knownAbout(owner ?? me)} />
    </main>
  );
}
