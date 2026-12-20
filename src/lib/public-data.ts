import "server-only";
import { unstable_cache } from "next/cache";
import { countFoundingCustomers, getPlans } from "./db";

/**
 * Plans and founding places for the public pages, cached so visitors don't each wait on the database.
 * Refreshed straight away when a price is saved or a payment comes in, and at least every minute.
 */
export const publicPricing = unstable_cache(
  async () => {
    const [plans, founded] = await Promise.all([getPlans(), countFoundingCustomers()]);
    return { plans, founded };
  },
  ["public-pricing"],
  { tags: ["plans"], revalidate: 60 },
);
