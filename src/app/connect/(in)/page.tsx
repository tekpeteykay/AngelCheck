import { ClientHome } from "@/components/app/ClientHome";
import { OfficeHome } from "@/components/app/OfficeHome";
import { StaffHome } from "@/components/app/StaffHome";
import { requireUser } from "@/lib/app/auth";

export default async function Home() {
  const me = await requireUser();
  if (me.role === "office") return <OfficeHome me={me} />;
  if (me.role === "staff") return <StaffHome me={me} />;
  return <ClientHome me={me} />;
}
