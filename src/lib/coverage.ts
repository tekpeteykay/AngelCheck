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

export function checkCoverage(input: string): CoverageResult {
  const town = input.trim().toLowerCase();
  for (const area of Object.keys(coverageDistricts)) {
    if (town === area.toLowerCase()) return { status: "covered", area, district: area };
  }
  const d = normaliseDistrict(input);
  if (!d) return { status: "invalid" };
  for (const [area, list] of Object.entries(coverageDistricts)) {
    if (list.includes(d)) return { status: "covered", area, district: d };
  }
  return { status: "not-covered", district: d };
}
