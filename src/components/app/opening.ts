import { getImageProps } from "next/image";

// A visit's card grows into the visit's page, and shrinks back into its place in the list when the page is closed.
// A plain layer on top of the app does the moving, while the next page loads underneath. The look is in connect.css (.cx-opening).

const GROW = 460;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const pageOf = (id: string) => `/connect/visits/${id}`;

/** The card that was opened last, and where it was. */
let opened: { id: string; from: string; which: number; scroll: number } | null = null;
/** The last two screens, to know that going back really leads to the card. */
let trail: string[] = [];
let layer: HTMLElement | null = null;

const cardsOf = (id: string) => [...document.querySelectorAll<HTMLElement>(`main [data-card="${id}"]`)];
/** Not for people who asked for less movement, nor on the office's wide layout, where a page isn't one card. */
const plain = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || (window.innerWidth >= 1024 && !!document.querySelector(".cx-office"));

export function sawScreen(path: string) {
  trail = [...trail, path].slice(-2);
  // Someone went elsewhere while the page was still on its way.
  if (layer && opened && path !== pageOf(opened.id) && path !== opened.from) drop();
}
const drop = () => {
  layer?.remove();
  layer = null;
};

/** The same picture the page is about to show, so the browser only fetches it once. */
function photo(cover: string) {
  const img = document.createElement("img");
  img.alt = "";
  img.className = "melt-photo";
  if (cover.startsWith("/connect/")) img.src = cover;
  else {
    const { sizes, srcSet, src } = getImageProps({ src: cover, alt: "", fill: true, sizes: "480px" }).props;
    Object.assign(img, { sizes: sizes ?? "", srcset: srcSet ?? "", src });
  }
  return img;
}

function makeLayer(picture: HTMLImageElement, card: HTMLElement, size: DOMRect) {
  drop();
  layer = document.createElement("div");
  layer.className = "cx-opening";
  layer.setAttribute("aria-hidden", "true");
  const top = document.createElement("div");
  top.className = "cx-opening-top melt";
  top.append(picture);
  const copy = card.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-card");
  copy.classList.add("cx-opening-card");
  Object.assign(copy.style, { width: `${size.width}px`, height: `${size.height}px` });
  // Where the rest of the page will be.
  const rest = document.createElement("div");
  rest.className = "cx-opening-rest";
  layer.append(top, rest, copy);
  document.body.append(layer);
  return { el: layer, top, copy };
}

const box = (r: { left: number; top: number; width: number; height: number }, round: string) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: round });
const screenBox = (r: DOMRect) => ({ left: r.left, top: 0, width: r.width, height: window.innerHeight });

/** Looks again every moment until `find` answers, or gives null when it has waited long enough. */
const until = <T,>(find: () => T | null | undefined, wait: number) =>
  new Promise<T | null>((ok) => {
    const start = performance.now();
    const look = () => {
      const x = find();
      if (x || performance.now() - start > wait) return ok(x ?? null);
      setTimeout(look, 30);
    };
    look();
  });

/** Call when a card is tapped. The link itself still opens the page. */
export async function openCard(card: HTMLElement, id: string, cover: string) {
  opened = { id, from: window.location.pathname, which: Math.max(0, cardsOf(id).indexOf(card)), scroll: window.scrollY };
  const column = card.closest(".cx-col")?.getBoundingClientRect();
  if (plain() || !column) return;
  const from = card.getBoundingClientRect();
  const { el, copy } = makeLayer(photo(cover), card, from);
  const grown = el.animate([box(from, getComputedStyle(card).borderRadius), box(screenBox(column), "0px")], { duration: GROW, easing: EASE, fill: "both" });
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "both" });
  const [there] = await Promise.all([until(() => window.location.pathname === pageOf(id) && document.querySelector("main"), 8000), grown.finished.catch(() => null)]);
  if (layer !== el) return;
  // The page's own photo is now in the same place, so the layer can simply fade.
  await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: there ? 260 : 0, fill: "both" }).finished.catch(() => null);
  if (layer === el) drop();
}

/**
 * Closes a visit's page. True when it went back to the card it came from; otherwise the ordinary link should be followed.
 * `after` runs once the list is showing again.
 */
export function closeCard(id: string, back: () => void, after: () => void): boolean {
  const o = opened;
  if (!o || o.id !== id || trail.length < 2 || trail[0] !== o.from || trail[1] !== pageOf(id)) return false;
  const picture = document.querySelector<HTMLImageElement>("main [data-hero] img.melt-photo");
  const hero = document.querySelector<HTMLElement>("main [data-hero]")?.getBoundingClientRect();
  const move = !plain() && picture && hero;
  if (!move) {
    back();
    void until(() => window.location.pathname === o.from && document.querySelector("main"), 3000).then(after);
    return true;
  }
  drop();
  const cover = document.createElement("div");
  layer = cover;
  cover.className = "cx-opening";
  cover.setAttribute("aria-hidden", "true");
  Object.assign(cover.style, box(screenBox(hero), "0px"));
  const top = document.createElement("div");
  top.className = "cx-opening-top melt";
  top.style.height = `${hero.height}px`;
  top.append(picture.cloneNode());
  cover.append(top);
  document.body.append(cover);
  back();
  void shrink(o, cover, screenBox(hero)).then(after);
  return true;
}

async function shrink(o: NonNullable<typeof opened>, el: HTMLElement, from: ReturnType<typeof screenBox>) {
  const card = await until(() => window.location.pathname === o.from && !document.querySelector("main [data-hero]") && (cardsOf(o.id)[o.which] ?? cardsOf(o.id)[0]), 1500);
  if (layer !== el) return;
  let to: DOMRect | undefined;
  if (card) {
    // The list is where they left it, so it doesn't arrive all over again. That would also move the card while it is measured.
    document.querySelectorAll("main .cx-in > *").forEach((x) => x.getAnimations().forEach((a) => a.finish()));
    if (Math.abs(window.scrollY - o.scroll) > 2) window.scrollTo({ top: o.scroll, behavior: "instant" });
    // Cards that slide sideways start again from the first one.
    card.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    await new Promise((ok) => requestAnimationFrame(ok));
    to = card.getBoundingClientRect();
  }
  if (card && to?.width) {
    const copy = card.cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-card");
    copy.classList.add("cx-opening-card");
    Object.assign(copy.style, { width: `${to.width}px`, height: `${to.height}px` });
    el.append(copy);
    copy.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], { duration: GROW, fill: "both" });
    await el.animate([box(from, "0px"), box(to, getComputedStyle(card).borderRadius)], { duration: GROW, easing: EASE, fill: "both" }).finished.catch(() => null);
  }
  await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: to ? 120 : 220, fill: "both" }).finished.catch(() => null);
  if (layer === el) drop();
}
