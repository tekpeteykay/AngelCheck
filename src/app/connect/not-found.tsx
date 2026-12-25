import { Empty } from "@/components/app/kit";
import { LiquidButton } from "@/components/LiquidButton";
import { getAppT } from "@/lib/app/auth";

export default async function AppNotFound() {
  const t = await getAppT();
  return (
    <main className="cx-col flex min-h-svh items-center px-5">
      <Empty icon="search" title={t("We couldn’t find that")} text={t("It may have been moved, or it isn’t shared with you.")}>
        <LiquidButton href="/connect" variant="navy">{t("Go to Home")}</LiquidButton>
      </Empty>
    </main>
  );
}
