import { Empty } from "@/components/app/kit";
import { LiquidButton } from "@/components/LiquidButton";

export default function AppNotFound() {
  return (
    <main className="cx-col flex min-h-svh items-center px-5">
      <Empty icon="search" title="We couldn’t find that" text="It may have been moved, or it isn’t shared with you.">
        <LiquidButton href="/connect" variant="navy">Go to Home</LiquidButton>
      </Empty>
    </main>
  );
}
