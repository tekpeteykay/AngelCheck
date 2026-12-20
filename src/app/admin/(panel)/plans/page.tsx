import { requireAdmin } from "@/lib/admin-auth";
import { getPlans } from "@/lib/db";
import { gbp, type Plan } from "@/lib/pricing";
import { deletePlan, restorePlan, updatePlan } from "../../actions";
import { AdminList, type ListRow } from "../../_components/AdminList";
import { Notice, PageTitle, param } from "../../_components/bits";

export const dynamic = "force-dynamic";

const kinds: Record<string, string> = { subscription: "UK monthly plans", international: "International family plans", "one-off": "One-off services" };
const kindOrder = Object.keys(kinds);

function PlanForm({ p }: { p?: Plan }) {
  const id = p?.id ?? "new";
  return (
    <form action={updatePlan} className="grid gap-3 text-navy-900 md:grid-cols-4">
      <input type="hidden" name="id" value={id} />
      <label className="text-[12.5px] font-semibold md:col-span-2">Name<input name="name" required defaultValue={p?.name} className="field mt-1 !py-2" /></label>
      <label className="text-[12.5px] font-semibold">Standard price £<input name="standard" required inputMode="decimal" defaultValue={p ? (p.standardPence / 100).toFixed(2) : ""} className="field mt-1 !py-2" /></label>
      <label className="text-[12.5px] font-semibold">Introductory price £ <span className="font-normal text-navy-900/65">(optional)</span><input name="intro" inputMode="decimal" defaultValue={p?.introPence ? (p.introPence / 100).toFixed(2) : ""} className="field mt-1 !py-2" /></label>
      <label className="text-[12.5px] font-semibold md:col-span-2">Allowance<input name="allowance" defaultValue={p?.allowance} className="field mt-1 !py-2" /></label>
      <label className="text-[12.5px] font-semibold md:col-span-2">Short summary<input name="summary" defaultValue={p?.summary} className="field mt-1 !py-2" /></label>
      <label className="text-[12.5px] font-semibold md:col-span-3">What’s included <span className="font-normal text-navy-900/65">(one per line)</span><textarea name="features" defaultValue={p?.features.join("\n")} rows={Math.max(3, (p?.features.length ?? 0) + 1)} className="field mt-1 !py-2" /></label>
      <div className="space-y-3">
        <label className="block text-[12.5px] font-semibold">Type
          <select name="kind" defaultValue={p?.kind ?? "subscription"} className="field mt-1 !py-2">
            {kindOrder.map((k) => <option key={k} value={k}>{kinds[k]}</option>)}
          </select>
        </label>
        {p ? <label className="block text-[12.5px] font-semibold">Order on page<input name="sort" type="number" defaultValue={p.sort} className="field mt-1 !py-2" /></label> : null}
        <label className="flex cursor-pointer items-center gap-2 text-[13px]"><input type="checkbox" name="active" defaultChecked={p ? p.active : false} className="h-4 w-4" /> Show on website</label>
        <label className="flex cursor-pointer items-center gap-2 text-[13px]"><input type="checkbox" name="highlight" defaultChecked={!!p?.highlight} className="h-4 w-4" /> Mark as most popular</label>
        <button className="w-full cursor-pointer rounded-full bg-navy-800 px-4 py-2.5 text-[13.5px] font-semibold text-white hover:bg-navy-700">{p ? "Save changes" : "Create plan"}</button>
        {!p ? <p className="text-[12px] text-navy-900/65">Leave “Show on website” off to keep it as a draft until it’s ready.</p> : null}
      </div>
    </form>
  );
}

function DeletePlan({ p }: { p: Plan }) {
  return (
    <details className="mt-4 border-t border-navy-900/8 pt-3">
      <summary className="inline-block cursor-pointer list-none rounded-full px-1 py-1 text-[13px] font-semibold text-navy-900/70 hover:text-[#b42318]">Delete this plan…</summary>
      <form action={deletePlan} className="mt-2 flex flex-wrap items-center gap-2 text-[13.5px] text-navy-900">
        <input type="hidden" name="id" value={p.id} />
        <span>Delete {p.name}? It disappears from the website and booking. Customers already paying aren’t affected, and you can restore it.</span>
        <button className="cursor-pointer rounded-full bg-[#b42318] px-4 py-2 text-[13px] font-semibold text-white">Yes, delete</button>
      </form>
    </details>
  );
}

export default async function Plans({ searchParams }: PageProps<"/admin/plans">) {
  await requireAdmin("owner");
  const sp = await searchParams;
  const all = await getPlans({ includeDeleted: true });
  const plans = all.filter((p) => !p.deletedAt);
  const deleted = all.filter((p) => p.deletedAt).sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
  const justDeleted = param(sp.deleted) ? all.find((p) => p.id === param(sp.deleted)) : undefined;

  const rows: ListRow[] = plans.map((p) => ({
    id: p.id,
    title: p.name,
    subtitle: p.allowance || p.summary,
    meta: p.introPence ? `${gbp(p.introPence)} · was ${gbp(p.standardPence)}` : gbp(p.standardPence),
    group: kinds[p.kind],
    badges: [
      ...(p.active ? [] : [{ text: "Hidden", tone: "grey" as const }]),
      ...(p.highlight ? [{ text: "Most popular", tone: "lime" as const }] : []),
      { text: kinds[p.kind].replace(/ plans?$| services$/i, ""), tone: "navy" as const },
    ],
    search: [p.summary, ...p.features].join(" "),
    sort: { order: kindOrder.indexOf(p.kind) * 10000 + p.sort, name: p.name, price: p.standardPence, priceDesc: -p.standardPence },
    body: (
      <>
        <PlanForm p={p} />
        <DeletePlan p={p} />
      </>
    ),
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="Plans & prices" lead="Click a plan to edit it. Prices are in pounds, including VAT. Changes show on the website, booking and payment pages straight away." />
      {param(sp.saved) ? <Notice>Saved {param(sp.saved)}.</Notice> : null}
      {param(sp.error) ? <Notice tone="error">{param(sp.error)}</Notice> : null}
      {justDeleted?.deletedAt ? (
        <Notice>
          <span className="flex flex-wrap items-center gap-3">
            Deleted {justDeleted.name}.
            <form action={restorePlan}>
              <input type="hidden" name="id" value={justDeleted.id} />
              {param(sp.was) === "on" ? <input type="hidden" name="show" value="on" /> : null}
              <button className="cursor-pointer rounded-full bg-navy-900 px-4 py-1.5 text-[13px] font-semibold text-white">Undo</button>
            </form>
          </span>
        </Notice>
      ) : null}
      <details className="mb-5 rounded-2xl bg-white px-4 py-3 text-[14px] text-navy-900">
        <summary className="cursor-pointer font-semibold">Price changes only affect new payments</summary>
        <p className="mt-2 text-navy-900/75">
          Customers who already pay every 4 weeks keep the price they signed up at. To change an existing customer’s price, update their subscription in the Stripe dashboard
          (Customers › their subscription › Update), and tell them first as your terms require.
        </p>
      </details>

      <AdminList
        rows={rows}
        groups={kindOrder.map((k) => kinds[k])}
        sorts={[
          { key: "order", label: "Order on website" },
          { key: "name", label: "Name A–Z" },
          { key: "price", label: "Price, low to high" },
          { key: "priceDesc", label: "Price, high to low" },
        ]}
        searchPlaceholder="Search plans…"
        initialOpen={param(sp.open) ?? null}
        add={{ label: "Add a plan", body: <PlanForm /> }}
      />

      {deleted.length ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-[13px] font-semibold uppercase tracking-[0.12em] text-navy-900/65">Deleted plans ({deleted.length})</summary>
          <ul className="mt-3 overflow-hidden rounded-[1.25rem] bg-white">
            {deleted.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-900/8 px-5 py-3 last:border-0">
                <span className="text-[14.5px] text-navy-900">
                  <strong>{p.name}</strong> <span className="text-navy-900/65">· {gbp(p.standardPence)} · deleted {new Date(p.deletedAt!).toLocaleDateString("en-GB")}</span>
                </span>
                <form action={restorePlan}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="cursor-pointer rounded-full bg-mist px-4 py-2 text-[13px] font-semibold text-navy-900 hover:bg-lime-300">Restore</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
