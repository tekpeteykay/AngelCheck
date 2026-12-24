// Bespoke AngelCheck icon set. Drawn for this brand: soft rounded strokes
// with a small "halo" accent taken from the logo. No third-party icon library.

import type { SVGProps } from "react";

export const iconNames = [
  "arrowUpRight",
  "arrowRight",
  "arrowLeft",
  "search",
  "close",
  "menu",
  "chevronDown",
  "plus",
  "teacup",
  "door",
  "cap",
  "globe",
  "sprout",
  "blocks",
  "calendarHeart",
  "doorbell",
  "keyhouse",
  "shieldLeaf",
  "badge",
  "pinCheck",
  "lockHeart",
  "thread",
  "ladder",
  "heartCheck",
  "phone",
  "mail",
  "pin",
  "clock",
  "alert",
  "halo",
  "card",
  "chat",
  "bell",
  "play",
  "pause",
  "tick",
] as const;

export type IconName = (typeof iconNames)[number];

type Props = SVGProps<SVGSVGElement> & { name: IconName; size?: number; title?: string };

export function Icon({ name, size = 22, title, className, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      className={name.startsWith("arrow") ? `icon-directional ${className ?? ""}` : className}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {paths[name]}
    </svg>
  );
}

const halo = (cx: number, cy: number, rx = 3.2, ry = 1.1) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} strokeWidth={1.4} />
);

const paths: Record<IconName, React.ReactNode> = {
  arrowUpRight: (
    <>
      <path d="M7.5 16.5 16 8" />
      <path d="M9.5 7.6c2.4-.3 4.6-.3 6.7.2.5 2.1.5 4.3.2 6.7" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4.5 12h14" />
      <path d="M13.5 6.8c1.7 2.2 3.4 3.9 5.2 5.2-1.8 1.3-3.5 3-5.2 5.2" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M19.5 12h-14" />
      <path d="M10.5 6.8C8.8 9 7.1 10.7 5.3 12c1.8 1.3 3.5 3 5.2 5.2" />
    </>
  ),
  search: (
    <>
      <circle cx="10.6" cy="10.6" r="6.1" />
      <path d="M15.2 15.2 20 20" />
      <path d="M7.8 9.2c.5-1.1 1.4-1.8 2.6-2" strokeWidth={1.4} />
    </>
  ),
  close: (
    <>
      <path d="M6.5 6.5c3.8 3.4 7.6 7.3 11 11" />
      <path d="M17.5 6.5c-3.6 3.5-7.4 7.4-11 11" />
    </>
  ),
  menu: (
    <>
      <path d="M4 8.5h16" />
      <path d="M9 15.5h11" />
    </>
  ),
  chevronDown: <path d="M7 10c1.8 2.1 3.4 3.4 5 3.4s3.2-1.3 5-3.4" />,
  plus: (
    <>
      <path d="M12 5.5v13" />
      <path d="M5.5 12h13" />
    </>
  ),
  teacup: (
    <>
      <path d="M4.5 10h11v3.2a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V10Z" />
      <path d="M15.5 11.2h1.3a2.2 2.2 0 0 1 0 4.4h-1.6" />
      <path d="M3.5 20.5h14" />
      <path d="M8.2 7.2c-.6-.8-.6-1.6 0-2.4M11.4 7.2c-.6-.8-.6-1.6 0-2.4" />
    </>
  ),
  door: (
    <>
      <path d="M6 20.5V5.2c0-.9.7-1.7 1.7-1.7h8.6c1 0 1.7.8 1.7 1.7v15.3" />
      <path d="M3.8 20.5h16.4" />
      <circle cx="14.6" cy="12.4" r=".9" fill="currentColor" stroke="none" />
      <path d="M9.2 7.4h5.6" />
    </>
  ),
  cap: (
    <>
      <path d="m2.8 9.4 9.2-4.2 9.2 4.2-9.2 4.2-9.2-4.2Z" />
      <path d="M6.6 11.3v4.1c1.6 1.4 3.4 2 5.4 2s3.8-.6 5.4-2v-4.1" />
      <path d="M21.2 9.4v4.8" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12.6" r="7.9" />
      <path d="M4.3 10.4c2.5.9 5 1.3 7.7 1.3s5.2-.4 7.7-1.3" />
      <path d="M12 4.7c-2 2.3-3 4.9-3 7.9s1 5.6 3 7.9c2-2.3 3-4.9 3-7.9s-1-5.6-3-7.9Z" />
      {halo(12, 2.6, 2.6, 0.8)}
    </>
  ),
  sprout: (
    <>
      <path d="M12 20.5v-7.6" />
      <path d="M12 12.9c0-3.8 2.6-6.3 7-6.4.1 4.4-2.4 6.8-7 6.4Z" />
      <path d="M12 15.1c-.3-3.3-2.3-5.1-6.3-5.2-.1 3.6 2 5.4 6.3 5.2Z" />
      <path d="M7 20.5h10" />
    </>
  ),
  blocks: (
    <>
      <rect x="3.8" y="11.6" width="7.2" height="8.6" rx="1.6" />
      <rect x="13" y="7.6" width="7.2" height="12.6" rx="1.6" />
      <path d="M7.4 15.2v1.4M16.6 11.6v1.4M16.6 15.6v1.4" />
      {halo(7.4, 7.6, 2.6, 0.9)}
    </>
  ),
  calendarHeart: (
    <>
      <rect x="3.8" y="5.5" width="16.4" height="14.7" rx="3" />
      <path d="M8 3.5v3.6M16 3.5v3.6M3.8 10h16.4" />
      <path d="M12 17.6s-3-1.7-3-3.6c0-.9.7-1.6 1.6-1.6.6 0 1.1.3 1.4.8.3-.5.8-.8 1.4-.8.9 0 1.6.7 1.6 1.6 0 1.9-3 3.6-3 3.6Z" />
    </>
  ),
  doorbell: (
    <>
      <rect x="7" y="3.5" width="10" height="17" rx="5" />
      <circle cx="12" cy="14.6" r="2.4" />
      <path d="M10.6 8h2.8" />
      <path d="M20 9.5c.8 1.4.8 3.4 0 4.8M4 9.5c-.8 1.4-.8 3.4 0 4.8" strokeWidth={1.4} />
    </>
  ),
  keyhouse: (
    <>
      <path d="M3.8 11.2 12 4.3l8.2 6.9" />
      <path d="M5.9 9.5v10.7h12.2V9.5" />
      <circle cx="12" cy="13.2" r="1.9" />
      <path d="M12 15.1v2.6" />
    </>
  ),
  shieldLeaf: (
    <>
      <path d="M12 3.4c2.4 1.6 4.9 2.4 7.4 2.4 0 7.2-2.4 11.6-7.4 14.3C7 17.4 4.6 13 4.6 5.8 7.1 5.8 9.6 5 12 3.4Z" />
      <path d="M9 14.6c.2-3.1 2.1-4.9 5.8-5.1 0 3.4-2 5.2-5.8 5.1Zm0 0 2.6-2.3" />
    </>
  ),
  badge: (
    <>
      <rect x="4.5" y="6.2" width="15" height="14" rx="2.6" />
      <path d="M9.6 6.2V4.6c0-.6.5-1.1 1.1-1.1h2.6c.6 0 1.1.5 1.1 1.1v1.6" />
      <circle cx="9.6" cy="12.6" r="2" />
      <path d="M6.9 17.4c.6-1.2 1.6-1.8 2.7-1.8s2.1.6 2.7 1.8M14.4 11.6h2.6M14.4 14.6h2" />
    </>
  ),
  pinCheck: (
    <>
      <path d="M12 21s-6.6-5.7-6.6-11.2a6.6 6.6 0 1 1 13.2 0C18.6 15.3 12 21 12 21Z" />
      <path d="m9.3 9.8 1.9 1.9 3.6-3.9" />
    </>
  ),
  lockHeart: (
    <>
      <rect x="4.6" y="10" width="14.8" height="10.5" rx="2.8" />
      <path d="M8 10V7.6a4 4 0 0 1 8 0V10" />
      <path d="M12 17.8s-2.4-1.3-2.4-2.9c0-.7.6-1.3 1.3-1.3.5 0 .9.3 1.1.6.2-.3.6-.6 1.1-.6.7 0 1.3.6 1.3 1.3 0 1.6-2.4 2.9-2.4 2.9Z" />
    </>
  ),
  thread: (
    <>
      <circle cx="6" cy="6.5" r="2.3" />
      <circle cx="18" cy="17.5" r="2.3" />
      <path d="M8.2 7.3c5.6 1.4 1.4 6.8 7.6 9.4" />
      <path d="M15.5 4.5h4v4M8.5 19.5h-4v-4" />
    </>
  ),
  ladder: (
    <>
      <path d="M4 19.5h4.6v-4.6h4.6v-4.6h4.6V5.7H20" />
      <path d="M15.6 3.6 20 5.7l-2.1 4.4" />
    </>
  ),
  heartCheck: (
    <>
      <path d="M12 20.3S3.6 15.5 3.6 9.7A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8.4 2.1c0 5.8-8.4 10.6-8.4 10.6Z" />
      <path d="m8.8 11.9 2.2 2.2 4.4-4.6" />
    </>
  ),
  phone: (
    <path d="M7.4 3.8 9.6 4.4l1.3 3.8-1.9 1.6a11.6 11.6 0 0 0 5.2 5.2l1.6-1.9 3.8 1.3.6 2.2c.2 1-.4 2-1.4 2.2-1 .2-2 .3-3 .1C10 18.1 5.9 14 5.1 8.2c-.2-1-.1-2 .1-3 .2-1 1.2-1.6 2.2-1.4Z" />
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="3" />
      <path d="M4.4 7.4c2.4 2.3 4.9 3.9 7.6 3.9s5.2-1.6 7.6-3.9" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.6-5.7-6.6-11.2a6.6 6.6 0 1 1 13.2 0C18.6 15.3 12 21 12 21Z" />
      <circle cx="12" cy="9.8" r="2.3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.4V12l3.1 2" />
    </>
  ),
  alert: (
    <>
      <path d="M10.4 4.7c.7-1.2 2.5-1.2 3.2 0l7 12.2c.7 1.2-.2 2.7-1.6 2.7H5c-1.4 0-2.3-1.5-1.6-2.7l7-12.2Z" />
      <path d="M12 9.4v4.2" />
      <circle cx="12" cy="16.4" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  halo: (
    <>
      <ellipse cx="12" cy="6.5" rx="6.5" ry="2.2" />
      <path d="M12 11.2v9.3M7.4 15.8h9.2" strokeWidth={1.4} />
    </>
  ),
  card: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.8" />
      <path d="M3 9.8h18M6.6 14.8h3.6" />
    </>
  ),
  chat: (
    <>
      <path d="M4.2 11.4c0-4 3.5-6.9 7.8-6.9s7.8 2.9 7.8 6.9-3.5 6.9-7.8 6.9c-1 0-2-.2-2.9-.5L4.6 19.4l1.2-3.6c-1-1.2-1.6-2.7-1.6-4.4Z" />
      <path d="M8.6 11.4h.01M12 11.4h.01M15.4 11.4h.01" strokeWidth={2.4} />
    </>
  ),
  bell: (
    <>
      <path d="M6.4 16.2V11a5.6 5.6 0 0 1 11.2 0v5.2l1.6 1.8H4.8l1.6-1.8Z" />
      <path d="M10 20.3c.5.5 1.2.8 2 .8s1.5-.3 2-.8" />
    </>
  ),
  play: <path d="M8 5.8c0-.9 1-1.4 1.7-.9l8.6 6.2c.6.4.6 1.3 0 1.8l-8.6 6.2c-.7.5-1.7 0-1.7-.9V5.8Z" />,
  pause: (
    <>
      <path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth={2.2} />
    </>
  ),
  tick: <path d="m5.5 12.6 4.1 4.1 8.9-9.6" />,
};
