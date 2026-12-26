"use client";

/** Free UK postcode service (no key, no cost, open government data). */
export const POSTCODES = "https://api.postcodes.io/postcodes";

const DIGITS = [..."0123456789"];
const LETTERS = [..."ABDEFGHJLNPQRSTUWXYZ"]; // the only letters used in the second half of a postcode
const kept = new Map<string, string[]>();

async function starting(prefix: string, signal: AbortSignal): Promise<string[]> {
  const had = kept.get(prefix);
  if (had) return had;
  const r = await fetch(`${POSTCODES}/${prefix}/autocomplete?limit=100`, { signal });
  if (!r.ok) throw new Error(`Postcode suggestions failed (${r.status})`);
  const list: string[] = (await r.json()).result ?? [];
  kept.set(prefix, list);
  return list;
}
const all = async (prefixes: string[], signal: AbortSignal) => (await Promise.all(prefixes.map((p) => starting(p, signal)))).flat();

/**
 * Postcodes that match what someone has typed so far.
 * The service ignores spaces, so it takes "DY1 4" for DY14, which is a different place. A letter after the
 * number settles it ("DY14A" can only be DY1 4A…), so short districts are asked for a letter at a time.
 */
export async function matchPostcodes(typed: string, signal: AbortSignal): Promise<string[]> {
  const text = typed.toUpperCase().replace(/[^A-Z\d ]/g, "").trimStart().replace(/ +/g, " ");
  const plain = text.replace(/ /g, "");
  const [, district, number] = /^([A-Z]{1,2}\d) ?(\d?)$/.exec(text) ?? [];
  if (!district) return starting(plain, signal);
  const near = await all(number ? LETTERS.map((l) => district + number + l) : DIGITS.map((d) => `${district}${d}A`), signal);
  // Without a space, "DY14" could still be either place, so both are offered.
  if (text.includes(" ") && near.length) return near;
  return [...new Set([...near, ...(await starting(plain, signal))])];
}
