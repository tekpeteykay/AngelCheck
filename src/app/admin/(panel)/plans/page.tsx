import { requireAdmin } from "@/lib/admin-auth";
import { getPlans } from "@/lib/db";
import { updatePlan } from "../../actions";
import { Notice, PageTitle, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

const kinds: Record<string, string> = { subscription: "UK monthly plans", international: "International family plans", "one-off": "One-off services" };

export default async function Plans({ searchParams }: PageProps<"/admin/plans">) {
  await requireAdmin("owner");
  const sp = await searchParams;
  const plans = await getPlans();
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Plans & prices" lead="Names, what’s included and prices (in pounds, including VAT). Changes show on the website, booking and payment pages straight away." />
      {param(sp.saved) ? <Notice>Saved {param(sp.saved)}.</Notice> : null}
      <Notice tone="info">
        <strong>Price changes only affect new payments.</strong> Customers who already pay every 4 weeks keep the price they signed up at. To change an existing
        customer’s price, update their subscription in the Stripe dashboard (Customers › their subscription › Update), and tell them first as your terms require.
      </Notice>
      {Object.entries(kinds).map(([kind, title]) => (
        <section key={kind} className="mb-8">
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-navy-900/65">{title}</h2>
          <div className="space-y-3">
            {plans
              .filter((p) => p.kind === kind)
              .map((p) => (
                <form key={p.id} action={updatePlan} className="grid gap-3 rounded-[1.3rem] bg-white p-5 text-navy-900 md:grid-cols-4">
                  <input type="hidden" name="id" value={p.id} />
                  <label className="text-[12.5px] font-semibold md:col-span-2">Name<input name="name" defaultValue={p.name} className="field mt-1 !py-2" /></label>
                  <label className="text-[12.5px] font-semibold">Standard price £<input name="standard" inputMode="decimal" defaultValue={(p.standardPence / 100).toFixed(2)} className="field mt-1 !py-2" /></label>
                  <label className="text-[12.5px] font-semibold">Introductory price £ <span className="font-normal text-navy-900/65">(optional)</span><input name="intro" inputMode="decimal" defaultValue={p.introPence ? (p.introPence / 100).toFixed(2) : ""} className="field mt-1 !py-2" /></label>
                  <label className="text-[12.5px] font-semibold md:col-span-2">Allowance<input name="allowance" defaultValue={p.allowance} className="field mt-1 !py-2" /></label>
                  <label className="text-[12.5px] font-semibold md:col-span-2">Short summary<input name="summary" defaultValue={p.summary} className="field mt-1 !py-2" /></label>
                  <label className="text-[12.5px] font-semibold md:col-span-3">What’s included <span className="font-normal text-navy-900/65">(one per line)</span><textarea name="features" defaultValue={p.features.join("\n")} rows={Math.max(3, p.features.length + 1)} className="field mt-1 !py-2" /></label>
                  <div className="space-y-3">
                    <label className="block text-[12.5px] font-semibold">Order on page<input name="sort" type="number" defaultValue={p.sort} className="field mt-1 !py-2" /></label>
                    <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="active" defaultChecked={p.active} className="h-4 w-4" /> Show on website</label>
                    <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="highlight" defaultChecked={!!p.highlight} className="h-4 w-4" /> Mark as most popular</label>
                    <button className="w-full rounded-full bg-navy-800 px-4 py-2.5 text-[13.5px] font-semibold text-white">Save {p.name}</button>
                  </div>
                </form>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
