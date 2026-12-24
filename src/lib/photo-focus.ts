/**
 * Where the people are in each built-in photo, as a CSS object-position, so that cropping keeps faces in view.
 * `wide` is for landscape and square slots, `tall` for portrait slots, where usually only one or two faces fit.
 * Photos uploaded in the CMS aren't listed here and stay centred.
 */
const focus: Record<string, { wide: string; tall: string }> = {
  "/images/you-cant-always-be-there-we-can.jpg": { wide: "92% 30%", tall: "50% 50%" },
  "/images/regular-wellbeing-check.jpg": { wide: "92% 30%", tall: "50% 50%" },
  "/images/you-cant-always-be-there-we-can-doorstep.jpg": { wide: "95% 30%", tall: "60% 50%" },
  "/images/one-off-wellbeing-check.jpg": { wide: "100% 30%", tall: "50% 50%" },
  "/images/neighbourhood-walk.jpg": { wide: "85% 20%", tall: "70% 50%" },
  "/images/independent-living-support.jpg": { wide: "60% 20%", tall: "62% 50%" },
  "/images/international-family-reassurance.jpg": { wide: "43% 15%", tall: "38% 50%" },
  "/images/corporate-and-institutional-wellbeing.jpg": { wide: "50% 40%", tall: "55% 50%" },
  "/images/community-wellbeing.jpg": { wide: "72% 50%", tall: "80% 50%" },
  "/images/compassionate-home-care-visit.jpg": { wide: "50% 25%", tall: "50% 50%" },
  "/images/trust-and-safeguarding.jpg": { wide: "5% 20%", tall: "15% 50%" },
  "/images/staff-careers.jpg": { wide: "45% 0%", tall: "45% 50%" },
  "/images/friends-laughing-together.jpg": { wide: "48% 50%", tall: "50% 50%" },
  "/images/smiling-client-at-home.jpg": { wide: "40% 30%", tall: "42% 50%" },
  "/images/cooking-at-home.jpg": { wide: "50% 55%", tall: "50% 75%" },
  "/images/community-hands-together.jpg": { wide: "40% 60%", tall: "45% 50%" },
  "/images/careers-team.jpg": { wide: "50% 0%", tall: "50% 0%" },
};

export const sitePhotos = Object.keys(focus);

export function photoFocus(src: string) {
  return focus[src] ?? { wide: "50% 50%", tall: "50% 50%" };
}
