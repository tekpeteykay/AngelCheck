import "server-only";
import { VectorTile, type VectorTileFeature } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";

// Draws one square of the app's map in AngelCheck's colours. The streets come from OpenFreeMap (free, no key; the data is
// OpenStreetMap's) and only our server asks for them, so nobody outside learns who is looking at which street.
// Everything about where maps come from is in this file: to change map company, change `load`.

const SOURCE = "https://tiles.openfreemap.org/planet";
/** The closest squares the source has. Closer ones are cut out of these. */
const DEEPEST = 14;
export const CLOSEST = 18;
const SIZE = 256;

export type Look = "light" | "dark";
type Colours = Record<"land" | "green" | "wood" | "water" | "place" | "house" | "edge" | "road" | "main" | "path" | "rail" | "words" | "wet", string>;
const looks: Record<Look, Colours> = {
  light: { land: "#eef1ec", green: "#d9ecb4", wood: "#c8e2ab", water: "#b9cff5", place: "#e6e9f1", house: "#dbe0ea", edge: "#cdd4e2", road: "#ffffff", main: "#f6f9d9", path: "#c3cbdb", rail: "#b7bfd1", words: "#33426f", wet: "#2f55a8" },
  dark: { land: "#13205a", green: "#1d4255", wood: "#1b4b52", water: "#0a1238", place: "#182867", house: "#22347c", edge: "#0e194a", road: "#3a4f9e", main: "#5468bd", path: "#33468f", rail: "#33468f", words: "#e3e9ff", wet: "#9db7ff" },
};

/** The whole of the UK and a little sea. Nothing else is ever drawn. */
export const inUk = (z: number, x: number, y: number) => {
  const n = 2 ** z;
  const lng = (v: number) => (v / n) * 360 - 180;
  const lat = (v: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / n))) * 180) / Math.PI;
  return lng(x + 1) > -9 && lng(x) < 2.5 && lat(y) > 49.5 && lat(y + 1) < 61.2;
};

/** The source's address has the date of its newest data in it, so it is looked up once a day. */
async function load(z: number, x: number, y: number) {
  const about = await fetch(SOURCE, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
  if (!about.ok) throw new Error(`Map source: ${about.status}`);
  const address: string = (await about.json()).tiles[0];
  const res = await fetch(address.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)), { next: { revalidate: 7 * 86400 }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Map square: ${res.status}`);
  return new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
}

type Dot = { x: number; y: number };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const big = new Set(["motorway", "trunk", "primary"]);
const middle = new Set(["secondary", "tertiary"]);
const small = new Set(["minor", "service"]);

export async function drawTile(look: Look, z: number, x: number, y: number): Promise<string> {
  const c = looks[look];
  const from = Math.min(z, DEEPEST);
  const cut = 2 ** (z - from);
  const tile = await load(from, Math.floor(x / cut), Math.floor(y / cut));
  const each = (layer: string) => {
    const l = tile.layers[layer];
    return l ? Array.from({ length: l.length }, (_, i) => l.feature(i)) : [];
  };
  /** A feature's lines in this square's own dots, without the ones that miss it. */
  const lines = (f: VectorTileFeature, room = 12): Dot[][] => {
    const k = (SIZE * cut) / f.extent;
    return f.loadGeometry().flatMap((line) => {
      const dots = line.map((p) => ({ x: p.x * k - (x % cut) * SIZE, y: p.y * k - (y % cut) * SIZE }));
      const xs = dots.map((p) => p.x), ys = dots.map((p) => p.y);
      return Math.max(...xs) < -room || Math.min(...xs) > SIZE + room || Math.max(...ys) < -room || Math.min(...ys) > SIZE + room ? [] : [dots];
    });
  };
  const n = (v: number) => String(Math.round(v * 10) / 10);
  const draw = (list: VectorTileFeature[], close = false) => list.map((f) => lines(f).map((d) => `M${d.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}${close ? "Z" : ""}`).join("")).join("");
  const out: string[] = [];
  const area = (d: string, fill: string) => { if (d) out.push(`<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`); };
  const line = (d: string, colour: string, width: number, more = "") => { if (d) out.push(`<path d="${d}" fill="none" stroke="${colour}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`); };
  const is = (f: VectorTileFeature, ...names: string[]) => names.includes(String(f.properties.class));

  const cover = each("landcover");
  const use = each("landuse");
  // One feature at a time: two overlapping greens in one shape would cut a hole in each other.
  for (const f of use) if (is(f, "school", "college", "university", "hospital", "retail", "commercial", "industrial")) area(draw([f], true), c.place);
  for (const f of cover) if (is(f, "grass")) area(draw([f], true), c.green);
  for (const f of use) if (is(f, "pitch", "playground", "cemetery")) area(draw([f], true), c.green);
  for (const f of cover) if (is(f, "wood")) area(draw([f], true), c.wood);
  for (const f of each("water")) area(draw([f], true), c.water);
  const rivers = each("waterway").filter((f) => f.type === 2 && !f.properties.brunnel);
  line(draw(rivers.filter((f) => is(f, "river", "canal"))), c.water, z >= 15 ? 5 : 2.5);
  if (z >= 15) line(draw(rivers.filter((f) => is(f, "stream"))), c.water, 2);
  if (z >= 16) for (const f of each("building")) area(draw([f], true), c.house);

  // Roads, with the smallest underneath. Each size gets its edges first, so junctions stay open.
  const roads = each("transportation").filter((f) => f.type === 2);
  if (z >= 15) line(draw(roads.filter((f) => is(f, "path", "track"))), c.path, z >= 17 ? 2.5 : 1.5, ' stroke-dasharray="1 5"');
  line(draw(roads.filter((f) => is(f, "rail"))), c.rail, z >= 15 ? 2 : 1, z >= 15 ? ' stroke-dasharray="7 4"' : "");
  const wide = 2 ** (Math.max(z, 13) - 16);
  const sizes: [Set<string>, string, number, number][] = [
    [small, c.road, Math.max(1, 7.5 * wide), 14],
    [middle, c.road, Math.max(1.6, 10.5 * wide), 11],
    [big, c.main, Math.max(2.2, 13 * wide), 5],
  ];
  for (const [names, , width, since] of sizes) if (z >= since) line(draw(roads.filter((f) => names.has(String(f.properties.class)))), c.edge, width + (z >= 15 ? 2.2 : 1.2));
  for (const [names, colour, width, since] of sizes) if (z >= since) line(draw(roads.filter((f) => names.has(String(f.properties.class)))), colour, width);

  // Names. Squares can't write over each other's edges, so a name is only written where all of it fits.
  const taken: { l: number; t: number; r: number; b: number }[] = [];
  const write = (name: string, at: Dot, size: number, colour: string, turn = 0, weight = 600) => {
    const w = name.length * size * 0.56 + 6, h = size * 1.3, a = (turn * Math.PI) / 180;
    const half = { x: (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2, y: (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2 };
    const box = { l: at.x - half.x, t: at.y - half.y, r: at.x + half.x, b: at.y + half.y };
    if (box.l < 0 || box.t < 0 || box.r > SIZE || box.b > SIZE || taken.some((o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t)) return;
    taken.push(box);
    out.push(`<text x="${n(at.x)}" y="${n(at.y)}" font-size="${size}" font-weight="${weight}" fill="${colour}"${turn ? ` transform="rotate(${n(turn)} ${n(at.x)} ${n(at.y)})"` : ""}>${esc(name)}</text>`);
  };
  const nameOf = (f: VectorTileFeature) => String(f.properties["name:en"] ?? f.properties["name:latin"] ?? f.properties.name ?? "").slice(0, 60);
  const inside = (p: Dot) => p.x >= 0 && p.x < SIZE && p.y >= 0 && p.y < SIZE;

  // Letter size, and the furthest in and out that kind of place is named.
  const ranks: Record<string, [size: number, most: number, since: number]> = { city: [15, 13, 5], town: [13, 14, 9], village: [12, 15, 12], suburb: [12, 15, 12], hamlet: [11, 15, 13], neighbourhood: [11, 15, 14] };

    for (const [kind, [size, most, since]] of Object.entries(ranks))
      if (z >= since && z <= most)
        for (const f of each("place").filter((p) => is(p, kind))) {
          const p = lines(f)[0]?.[0];
          const name = nameOf(f);
          const w = name.length * size * 0.56 + 8;
          // Moved in a little from an edge rather than left out.
          if (p && inside(p) && w < SIZE) write(name, { x: Math.min(SIZE - w / 2, Math.max(w / 2, p.x)), y: Math.min(SIZE - 12, Math.max(12, p.y)) }, size, c.words, 0, 700);
        }
  if (z >= 15) {
    const best = new Map<string, { at: Dot; turn: number; long: number }>();
    for (const f of each("transportation_name")) {
      const name = f.type === 2 && !is(f, "path", "track", "service") ? nameOf(f) : "";
      if (!name) continue;
      for (const dots of lines(f, 0)) for (const run of straights(dots)) {
        const s = clip(run[0], run[1]);
        if (!s) continue;
        const long = Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y);
        if (long <= (best.get(name)?.long ?? 0)) continue;
        let turn = (Math.atan2(s[1].y - s[0].y, s[1].x - s[0].x) * 180) / Math.PI;
        if (turn > 90) turn -= 180;
        if (turn <= -90) turn += 180;
        best.set(name, { at: { x: (s[0].x + s[1].x) / 2, y: (s[0].y + s[1].y) / 2 }, turn, long });
      }
    }
    const size = z >= 17 ? 12.5 : 11;
    for (const [name, b] of [...best].sort((a, d) => d[1].long - a[1].long)) if (b.long > name.length * size * 0.56) write(name, b.at, size, c.words, b.turn);
  }
  if (z >= 16)
    for (const f of [...each("poi"), ...each("water_name")]) {
      const wet = is(f, "lake", "river", "pond", "canal");
      if (!wet && !is(f, "park", "school", "hospital", "railway", "library", "place_of_worship", "college")) continue;
      const p = f.type === 1 ? lines(f)[0]?.[0] : null;
      if (p && inside(p)) write(nameOf(f), p, 11, wet ? c.wet : c.words, 0, 500);
    }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${c.land}"/>${out.filter((o) => !o.startsWith("<text")).join("")}<g font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" text-anchor="middle" dominant-baseline="central" paint-order="stroke" stroke="${c.land}" stroke-width="3" stroke-linejoin="round">${out.filter((o) => o.startsWith("<text")).join("")}</g></svg>`;
}

/** The nearly straight parts of a line, as pairs of ends. */
function straights(dots: Dot[]): [Dot, Dot][] {
  const out: [Dot, Dot][] = [];
  const angle = (a: Dot, b: Dot) => Math.atan2(b.y - a.y, b.x - a.x);
  let from = 0;
  for (let i = 1; i < dots.length; i++) {
    const next = dots[i + 1];
    const bend = next ? Math.abs(Math.sin(angle(dots[i], next) - angle(dots[from], dots[i]))) : 1;
    if (bend < 0.14 && next) continue;
    out.push([dots[from], dots[i]]);
    from = i;
  }
  return out;
}

/** The part of a line inside the square (Liang-Barsky), or null. */
function clip(a: Dot, b: Dot): [Dot, Dot] | null {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x], [dx, SIZE - a.x], [-dy, a.y], [dy, SIZE - a.y]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
  }
  return t0 < t1 ? [{ x: a.x + dx * t0, y: a.y + dy * t0 }, { x: a.x + dx * t1, y: a.y + dy * t1 }] : null;
}
