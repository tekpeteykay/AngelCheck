import "server-only";

/**
 * UK address search with Ideal Postcodes (https://ideal-postcodes.co.uk), using Royal Mail's address file.
 * Switched on by IDEAL_POSTCODES_API_KEY (starts "ak_"). The key stays on the server: the browser only
 * talks to our own /api/address routes. Without a key, the booking form uses plain address boxes.
 */
const BASE = "https://api.ideal-postcodes.co.uk/v1";

export function addressSearchEnabled() {
  return !!process.env.IDEAL_POSTCODES_API_KEY?.trim();
}

export type AddressHit = { id: string; text: string };
export type FullAddress = { line1: string; town: string; postcode: string };

export async function searchAddresses(query: string): Promise<AddressHit[]> {
  const key = process.env.IDEAL_POSTCODES_API_KEY?.trim();
  if (!key) return [];
  const url = `${BASE}/autocomplete/addresses?${new URLSearchParams({ api_key: key, query, context: "GBR", limit: "8" })}`;
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`Address search failed (${r.status})`);
  const j = (await r.json()) as { result?: { hits?: { id: string; suggestion: string }[] } };
  return (j.result?.hits ?? []).map((h) => ({ id: h.id, text: h.suggestion }));
}

export async function resolveAddress(id: string): Promise<FullAddress | null> {
  const key = process.env.IDEAL_POSTCODES_API_KEY?.trim();
  if (!key) return null;
  const r = await fetch(`${BASE}/autocomplete/addresses/${encodeURIComponent(id)}/gbr?${new URLSearchParams({ api_key: key })}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Address lookup failed (${r.status})`);
  const a = ((await r.json()) as { result?: Record<string, string> }).result;
  if (!a) return null;
  return {
    line1: [a.line_1, a.line_2, a.line_3].filter(Boolean).join(", "),
    town: titleCase(a.post_town || ""),
    postcode: a.postcode || "",
  };
}

/** Royal Mail towns come in capitals ("STOKE-ON-TRENT"); show them as "Stoke-on-Trent". */
function titleCase(t: string) {
  const small = new Set(["on", "upon", "in", "le", "under", "by", "the", "de", "en"]);
  return t
    .toLowerCase()
    .replace(/[a-z]+/g, (w, i: number) => (i > 0 && small.has(w) ? w : w[0].toUpperCase() + w.slice(1)));
}
