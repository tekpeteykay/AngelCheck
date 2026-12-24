// Planned initial coverage (subject to phased staffing). Postcode districts
// mapped to the eight proposed West Midlands areas.

const range = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);

export const coverageDistricts: Record<string, string[]> = {
  Dudley: ["DY1", "DY2", "DY3", "DY5", "DY6"],
  Stourbridge: ["DY7", "DY8", "DY9"],
  Halesowen: ["B62", "B63"],
  Birmingham: range("B", 1, 48).filter((d) => !["B39", "B41"].includes(d)),
  Sandwell: range("B", 64, 71),
  Wolverhampton: [...range("WV", 1, 11), "WV14"],
  Walsall: range("WS", 1, 10),
  Solihull: range("B", 90, 94),
};

export type CoverageResult =
  | { status: "covered"; area: string; district: string }
  | { status: "not-covered"; district: string }
  | { status: "invalid" };

export function normaliseDistrict(input: string): string | null {
  const s = input.toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim();
  if (!s) return null;
  // Full postcode ("DY1 4AB" / "DY14AB") or district only ("DY1")
  const full = s.replace(/\s+/g, "").match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
  if (full) return full[1];
  const district = s.replace(/\s+/g, "").match(/^[A-Z]{1,2}\d[A-Z\d]?$/);
  return district ? district[0] : null;
}

/** "dy14ab" becomes "DY1 4AB". Null when it isn't a whole UK postcode, such as just "DY1" or a town. */
export function fullPostcode(input: string): string | null {
  const m = input.toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[ABD-HJLNP-UW-Z]{2})$/);
  return m ? `${m[1]} ${m[2]}` : null;
}

/** Coverage areas as edited in the CMS: a name plus comma-separated postcode districts. */
export type CoverageArea = { name: string; districts: string };

export const defaultCoverageAreas: CoverageArea[] = Object.entries(coverageDistricts).map(([name, d]) => ({ name, districts: d.join(", ") }));

function districtList(a: CoverageArea) {
  return a.districts
    .toUpperCase()
    .split(/[\s,;]+/)
    .map((d) => d.trim())
    .filter(Boolean);
}

export function checkCoverage(input: string, areas: CoverageArea[] = defaultCoverageAreas): CoverageResult {
  const town = input.trim().toLowerCase();
  for (const a of areas) {
    if (town && town === a.name.trim().toLowerCase()) return { status: "covered", area: a.name, district: a.name };
  }
  const d = normaliseDistrict(input);
  if (!d) return { status: "invalid" };
  for (const a of areas) {
    if (districtList(a).includes(d)) return { status: "covered", area: a.name, district: d };
  }
  return { status: "not-covered", district: d };
}

/** For an address we are going to visit, where "Dudley" or "DY1" on its own isn't enough. */
export function checkVisitPostcode(input: string, areas: CoverageArea[] = defaultCoverageAreas): CoverageResult {
  const pc = fullPostcode(input);
  return pc ? checkCoverage(pc, areas) : { status: "invalid" };
}
