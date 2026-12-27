"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import type { Mini } from "@/lib/app/visits";
import { cx } from "../ui";
import { useT } from "../Language";
import { Outside } from "./client";
import { Avatar } from "./kit";

export type Spot = { lat: number; lng: number };
/** `who` makes the pin a face, `href` makes it open something, `note` is a few words under the face, `quiet` fades it. */
export type Pin = { id: string; at: Spot; label: string; who?: Pick<Mini, "id" | "name" | "photo">; note?: string; href?: string; quiet?: boolean };

const TILE = 256;
const CLOSEST = 18;
const FURTHEST = 6;

/** Where a spot is on the flat map of the world, `z` zooms in. */
const flat = (p: Spot, z: number) => {
  const s = Math.sin((p.lat * Math.PI) / 180);
  const w = TILE * 2 ** z;
  return { x: ((p.lng + 180) / 360) * w, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * w };
};
const globe = (x: number, y: number, z: number): Spot => {
  const w = TILE * 2 ** z;
  return { lng: (x / w) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / w))) * 180) / Math.PI };
};

type View = { at: Spot; zoom: number };
type Size = { w: number; h: number };

/** The view that shows every spot, with room round the edge for faces. */
function fit(spots: Spot[], size: Size): View {
  const p = spots.map((s) => flat(s, 0));
  const x = [Math.min(...p.map((q) => q.x)), Math.max(...p.map((q) => q.x))];
  const y = [Math.min(...p.map((q) => q.y)), Math.max(...p.map((q) => q.y))];
  const room = (n: number) => Math.max(40, n - 128);
  const zoom = Math.log2(Math.min(room(size.w) / Math.max(1e-9, x[1] - x[0]), room(size.h) / Math.max(1e-9, y[1] - y[0])));
  return { at: globe((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 0), zoom: Math.max(FURTHEST, Math.min(16, zoom)) };
}

/** Moves by dots on the screen, and zooms round one point of it. */
function shift(v: View, size: Size, dx: number, dy: number, by = 0, px = size.w / 2, py = size.h / 2): View {
  const zoom = Math.max(FURTHEST, Math.min(CLOSEST, v.zoom + by));
  const c = flat(v.at, zoom);
  const k = 1 - 2 ** (zoom - v.zoom);
  return { at: globe(c.x - dx - (px - size.w / 2) * k, c.y - dy - (py - size.h / 2) * k, zoom), zoom };
}

// The squares are drawn light or dark, so they change with the app.
const watchTheme = (f: () => void) => {
  const o = new MutationObserver(f);
  o.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => o.disconnect();
};
const theme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/**
 * A map of `pins`, in the app's colours. One finger up or down still scrolls the page; sideways, or two fingers, moves the map.
 * It is never the only way to read something: put the address, or the list, beside it in words.
 */
export function MapView({ pins, label, className, guide }: { pins: Pin[]; label: string; className?: string; guide?: string }) {
  const t = useT();
  const look = useSyncExternalStore(watchTheme, theme, () => "light" as const);
  const box = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  /** Set once they have moved the map by hand. Until then it follows the pins. */
  const [moved, setMoved] = useState<View | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const ready = size.w > 0 && pins.length > 0;
  const view = moved ?? (ready ? fit(pins.map((p) => p.at), size) : null);

  // The listeners below are added once, so they read the newest view from here.
  const latest = useRef(view);
  useEffect(() => { latest.current = view; });
  const move = useCallback((dx: number, dy: number, by = 0, px?: number, py?: number) => {
    const el = box.current;
    if (!el || !latest.current) return;
    latest.current = shift(latest.current, { w: el.clientWidth, h: el.clientHeight }, dx, dy, by, px, py);
    setMoved(latest.current);
  }, []);

  useEffect(() => {
    const el = box.current!;
    const o = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    o.observe(el);
    // A plain wheel scrolls the page. With Ctrl or Cmd, which is also what a trackpad pinch sends, it zooms.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      move(0, 0, -e.deltaY / 200, e.clientX - r.left, e.clientY - r.top);
    };
    // Two fingers belong to the map, whichever way they go.
    const two = (e: TouchEvent) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", two, { passive: false });
    el.addEventListener("touchmove", two, { passive: false });
    return () => {
      o.disconnect();
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", two);
      el.removeEventListener("touchmove", two);
    };
  }, [move]);

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || fingers.current.size > 1) return;
    if (!fingers.current.size) dragged.current = false;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const drag = (e: PointerEvent) => {
    const f = fingers.current;
    const was = f.get(e.pointerId);
    if (!was) return;
    // A tap on a face wobbles a little, so only a real drag takes the finger away from it. A finger going up or down is scrolling the page.
    if (!dragged.current && f.size < 2) {
      const dx = Math.abs(e.clientX - was.x), dy = Math.abs(e.clientY - was.y);
      if (Math.hypot(dx, dy) < 6 || (e.pointerType === "touch" && dy > dx)) return;
    }
    if (!dragged.current) {
      dragged.current = true;
      for (const id of f.keys()) box.current!.setPointerCapture(id);
    }
    const before = [...f.values()];
    f.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (f.size < 2) return move(e.clientX - was.x, e.clientY - was.y);
    const after = [...f.values()];
    const far = (p: typeof before) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
    const r = box.current!.getBoundingClientRect();
    move((e.clientX - was.x) / 2, (e.clientY - was.y) / 2, Math.log2(far(after) / far(before)), (after[0].x + after[1].x) / 2 - r.left, (after[0].y + after[1].y) / 2 - r.top);
  };
  const lift = (e: PointerEvent) => void fingers.current.delete(e.pointerId);
  const keys = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const by = ({ ArrowLeft: [60, 0, 0], ArrowRight: [-60, 0, 0], ArrowUp: [0, 60, 0], ArrowDown: [0, -60, 0], "+": [0, 0, 1], "=": [0, 0, 1], "-": [0, 0, -1] } as Record<string, number[]>)[e.key];
    if (!by) return;
    e.preventDefault();
    move(by[0], by[1], by[2]);
  };

  const squares: { key: string; src: string; style: React.CSSProperties }[] = [];
  const places: { pin: Pin; x: number; y: number }[] = [];
  if (view) {
    const z = Math.min(CLOSEST, Math.round(view.zoom));
    const k = 2 ** (view.zoom - z);
    const c = flat(view.at, z);
    const left = c.x - size.w / 2 / k;
    const top = c.y - size.h / 2 / k;
    for (let x = Math.floor(left / TILE); x * TILE < left + size.w / k; x++)
      for (let y = Math.floor(top / TILE); y * TILE < top + size.h / k; y++) {
        const src = `/connect/map/${look}/${z}/${x}/${y}`;
        squares.push({ key: src, src, style: { transform: `translate(${(x * TILE - left) * k}px, ${(y * TILE - top) * k}px) scale(${k * 1.003})` } });
      }
    for (const pin of pins) {
      const p = flat(pin.at, z);
      const at = { x: (p.x - left) * k, y: (p.y - top) * k };
      // Neighbours can share a postcode. They stand side by side instead of behind each other.
      while (places.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < 26)) at.x += 50;
      places.push({ pin, ...at });
    }
  }
  const broken = squares.length > 0 && squares.every((s) => failed.includes(s.src));

  return (
    <div data-guide={guide} className={cx("cx-map", className)}>
      <div ref={box} className="cx-map-land" role="group" tabIndex={0} aria-label={`${label}. ${t("Move the map with the arrow keys, and zoom with plus and minus.")}`} onKeyDown={keys} onPointerDown={down} onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift} onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}>
        {squares.map((s) => (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img key={s.key} src={s.src} alt="" draggable={false} style={s.style} className={failed.includes(s.src) ? "invisible" : undefined} onError={() => setFailed((f) => [...f, s.src])} />
        ))}
        <ul>
          {places.map(({ pin, x, y }) => {
            const body = pin.who ? (
              <>
                <Avatar who={pin.who} size={46} className="cx-map-face" />
                {pin.note ? <span className="cx-map-note">{pin.note}</span> : null}
              </>
            ) : (
              <svg aria-hidden className="cx-map-drop" width="36" height="46" viewBox="0 0 34 44"><path d="M17 42.5C9 33 3 25.5 3 17a14 14 0 0 1 28 0c0 8.5-6 16-14 25.5Z" /><circle cx="17" cy="17" r="5.5" /></svg>
            );
            return (
              <li key={pin.id} style={{ transform: `translate(${x}px, ${y}px)` }} className={pin.quiet ? "opacity-60" : undefined}>
                {pin.href ? <Link href={pin.href} draggable={false} aria-label={pin.label} className="cx-map-pin">{body}</Link> : <span className="cx-map-pin">{body}<span className="sr-only">{pin.label}</span></span>}
              </li>
            );
          })}
        </ul>
      </div>
      {broken ? <p role="status" className="cx-map-down">{t("The map isn’t loading just now.")}</p> : null}
      <div className="cx-map-zoom">
        <button type="button" aria-label={t("Closer")} onClick={() => move(0, 0, 1)}><svg aria-hidden width="20" height="20" viewBox="0 0 24 24"><path d="M12 5.5v13M5.5 12h13" /></svg></button>
        <button type="button" aria-label={t("Further out")} onClick={() => move(0, 0, -1)}><svg aria-hidden width="20" height="20" viewBox="0 0 24 24"><path d="M5.5 12h13" /></svg></button>
      </div>
      {/* The people who make the map ask for their names to be shown. */}
      <small dir="ltr" className="cx-map-credit"><Outside href="https://openfreemap.org">OpenFreeMap</Outside> <Outside href="https://www.openmaptiles.org/">© OpenMapTiles</Outside> <Outside href="https://www.openstreetmap.org/copyright">© OpenStreetMap</Outside></small>
    </div>
  );
}
