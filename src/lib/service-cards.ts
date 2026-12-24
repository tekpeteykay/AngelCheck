type Photos = { image: string; imageAlt: string; cardImage?: string; cardImageAlt?: string };

/** The photo a service shows in a grid or list of services. Its own page keeps the main photo. */
export function cardPhoto(s: Photos) {
  return s.cardImage ? { src: s.cardImage, alt: s.cardImageAlt ?? "" } : { src: s.image, alt: s.imageAlt };
}

/** Picks `count` services, in order where possible, so that main (uniform) photos and card photos take turns. */
export function alternatePhotos<T extends Photos>(services: T[], count: number): T[] {
  const left = [...services];
  const picked: T[] = [];
  while (left.length && picked.length < count) {
    const last = picked.at(-1);
    const next = last ? left.findIndex((s) => !!s.cardImage !== !!last.cardImage) : 0;
    picked.push(...left.splice(Math.max(0, next), 1));
  }
  return picked;
}
