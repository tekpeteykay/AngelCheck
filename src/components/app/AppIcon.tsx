import { Icon, iconNames, type IconName } from "../Icon";

// Extra AngelCheck icons for the app, in the same hand as components/Icon.tsx: soft strokes and the halo.
const extra = {
  heart: <path d="M12 20.3S3.6 15.5 3.6 9.7A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8.4 2.1c0 5.8-8.4 10.6-8.4 10.6Z" />,
  home: (<><path d="M4.2 11.4 12 5.6l7.8 5.8" /><path d="M6 10.4v7.4c0 1.2.8 2 2 2h8c1.2 0 2-.8 2-2v-7.4" /><path d="M9.6 15.2c1.4 1.2 3.4 1.2 4.8 0" /><ellipse cx="12" cy="2.9" rx="2.9" ry=".9" strokeWidth={1.4} /></>),
  diary: (<><rect x="3.8" y="5.5" width="16.4" height="14.7" rx="3.4" /><path d="M8 3.5v3.6M16 3.5v3.6M3.8 10h16.4" /><path d="m9 14.9 2 2 4-4.1" /></>),
  people: (<><circle cx="9" cy="9.4" r="3" /><path d="M3.6 19c.4-3.2 2.5-5 5.4-5s5 1.8 5.4 5" /><path d="M15.4 6.6a2.7 2.7 0 0 1 .4 5.3M17.2 14.6c1.8.6 2.9 2.1 3.2 4.4" /><ellipse cx="9" cy="3.9" rx="2.5" ry=".8" strokeWidth={1.4} /></>),
  person: (<><circle cx="12" cy="9.6" r="3.5" /><path d="M5.2 20c.5-3.8 3-5.8 6.8-5.8s6.3 2 6.8 5.8" /><ellipse cx="12" cy="3.4" rx="3" ry=".9" strokeWidth={1.4} /></>),
  star: <path d="M12 4.2c.9 2.6 1.5 4 2.4 4.7.9.6 2.5.7 5.2.8-2.1 1.7-3.2 2.8-3.5 3.8-.3 1.1.1 2.6.8 5.2-2.3-1.5-3.7-2.3-4.9-2.3s-2.6.8-4.9 2.3c.7-2.6 1.1-4.1.8-5.2-.3-1-1.4-2.1-3.5-3.8 2.7-.1 4.3-.2 5.2-.8.9-.7 1.5-2.1 2.4-4.7Z" />,
  camera: (<><path d="M4 9.6c0-1.4.9-2.3 2.3-2.3h1.5l1.4-2h5.6l1.4 2h1.5c1.4 0 2.3.9 2.3 2.3v7.1c0 1.4-.9 2.3-2.3 2.3H6.3C4.9 19 4 18.1 4 16.7V9.6Z" /><circle cx="12" cy="13" r="3.3" /></>),
  send: (<><path d="M4.6 11.2 19 4.9c.5-.2.9.2.7.7l-5.9 14c-.2.6-1 .5-1.2 0l-2-5.8-5.9-1.9c-.6-.2-.6-.5-.1-.7Z" /><path d="m10.7 13.6 3.6-3.7" /></>),
  share: (<><path d="M12 14.6V3.8" /><path d="M8.6 6.9C10 5.8 11.1 4.8 12 3.6c.9 1.2 2 2.2 3.4 3.3" /><path d="M8.4 10.4H7.2c-1 0-1.7.7-1.7 1.7v6.4c0 1 .7 1.7 1.7 1.7h9.6c1 0 1.7-.7 1.7-1.7v-6.4c0-1-.7-1.7-1.7-1.7h-1.2" /></>),
  addSquare: (<><rect x="4.4" y="4.4" width="15.2" height="15.2" rx="4" /><path d="M12 8.4v7.2M8.4 12h7.2" /></>),
  download: (<><path d="M12 4v10.4" /><path d="M8 11c1.8 1.3 3 2.4 4 3.9 1-1.5 2.2-2.6 4-3.9" /><path d="M5 17.6c.2 1.5 1 2.3 2.4 2.3h9.2c1.4 0 2.2-.8 2.4-2.3" /></>),
  chevronRight: <path d="M9.2 5.2c3.4 2.7 5.4 4.9 5.4 6.8s-2 4.1-5.4 6.8" />,
  chevronLeft: <path d="M14.8 5.2c-3.4 2.7-5.4 4.9-5.4 6.8s2 4.1 5.4 6.8" />,
  walk: (<><circle cx="13" cy="4.8" r="1.7" /><path d="M12.6 9 10.8 13.4l3.2 2.7.8 4.5" /><path d="M10.7 14.2 8 20.4" /><path d="M12.6 9c-1.9.2-3.3 1.2-4.1 3.2M12.8 9c.8 1.8 2 2.7 3.9 2.9" /></>),
  pencil: (<><path d="M5 19l.9-4L15.4 5.5a1.7 1.7 0 0 1 2.4 0l.7.7a1.7 1.7 0 0 1 0 2.4L9 18.1 5 19Z" /><path d="m13.8 7.2 3 3" /></>),
  dots: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={2.8} />,
  great: (<><circle cx="12" cy="12" r="8.4" /><path d="M8.8 9.7h.01M15.2 9.7h.01" strokeWidth={2.4} /><path d="M7.8 13c.6 2.4 2.1 3.6 4.2 3.6s3.6-1.2 4.2-3.6H7.8Z" /></>),
  good: (<><circle cx="12" cy="12" r="8.4" /><path d="M8.8 10h.01M15.2 10h.01" strokeWidth={2.4} /><path d="M8.3 13.7c1 1.6 2.2 2.4 3.7 2.4s2.7-.8 3.7-2.4" /></>),
  okay: (<><circle cx="12" cy="12" r="8.4" /><path d="M8.8 10h.01M15.2 10h.01" strokeWidth={2.4} /><path d="M8.8 14.8c2.1.5 4.3.5 6.4 0" /></>),
  low: (<><circle cx="12" cy="12" r="8.4" /><path d="M8.8 10h.01M15.2 10h.01" strokeWidth={2.4} /><path d="M8.8 16c.9-1.2 1.9-1.7 3.2-1.7s2.3.5 3.2 1.7" /></>),
  repeat: (<><path d="M5 11.4c.5-3.4 3-5.6 6.7-5.6 2.5 0 4.3.9 5.7 2.7" /><path d="M17.8 5v3.9h-3.9" /><path d="M19 12.6c-.5 3.4-3 5.6-6.7 5.6-2.5 0-4.3-.9-5.7-2.7" /><path d="M6.2 19v-3.9h3.9" /></>),
  moon: (<><path d="M18.9 14.9A7.6 7.6 0 0 1 9.4 5.2c.1-.5-.3-.8-.8-.6a8.3 8.3 0 1 0 10.9 11c.2-.5-.1-.9-.6-.7Z" /><path d="M15.6 5.2v3.2M14 6.8h3.2" strokeWidth={1.4} /></>),
  bin: (<><path d="M4.8 7.2h14.4" /><path d="M9.2 7c0-1.9.9-2.8 2.8-2.8s2.8.9 2.8 2.8" /><path d="m6.6 7.4.8 10.3c.1 1.4.9 2.1 2.2 2.1h4.8c1.3 0 2.1-.7 2.2-2.1l.8-10.3" /><path d="M10.2 11v5M13.8 11v5" /></>),
  archive: (<><path d="M4.2 5.6h15.6c.3 1.4.3 2.5 0 3.8H4.2c-.3-1.3-.3-2.4 0-3.8Z" /><path d="M5.6 9.6v7c0 1.6.9 2.4 2.4 2.4h8c1.5 0 2.4-.8 2.4-2.4v-7" /><path d="M10 13h4" /></>),
  putBack: (<><path d="M5.6 12.4v4.2c0 1.6.9 2.4 2.4 2.4h8c1.5 0 2.4-.8 2.4-2.4v-4.2" /><path d="M12 15.4V5.2" /><path d="M8.2 8.6c1.6-1 2.8-2.1 3.8-3.6 1 1.5 2.2 2.6 3.8 3.6" /></>),
  read: (<><path d="M12 4.8c4.7 0 8 2.8 8 6.7s-3.3 6.7-8 6.7c-.9 0-1.8-.1-2.6-.3L5.6 19.4l.8-3.2C4.9 15 4 13.4 4 11.5c0-3.9 3.3-6.7 8-6.7Z" /><path d="m8.8 11.6 2.2 2.2 4.2-4.4" /></>),
  unread: (<><path d="M13.6 4.9c-.5-.1-1-.1-1.6-.1-4.7 0-8 2.8-8 6.7 0 1.9.9 3.5 2.4 4.7l-.8 3.2 3.8-1.5c.8.2 1.7.3 2.6.3 4.7 0 8-2.8 8-6.7v-.6" /><circle cx="18.4" cy="6" r="2.4" fill="currentColor" stroke="none" /></>),
  tap: (<><path d="M10 12.6V6.7a1.6 1.6 0 0 1 3.2 0v5l3.7.8c1.4.3 2.2 1.4 2 2.8l-.4 2.4c-.3 1.9-1.5 2.9-3.4 2.9h-2.4c-1.3 0-2.2-.5-3-1.5l-3.3-4.4c-.9-1.2.6-2.6 1.8-1.7l1.8 1.4" /><path d="M7.2 8.7a4.6 4.6 0 1 1 8.8 0" strokeWidth={1.4} /></>),
  outside: (<><path d="M12.8 5H8c-1.8 0-3 1.2-3 3v8c0 1.8 1.2 3 3 3h8c1.8 0 3-1.2 3-3v-4.8" /><path d="M11.4 12.6 19 5" /><path d="M14.8 4.6c1.7-.1 3.2 0 4.5.2.3 1.4.3 2.9.2 4.5" /></>),
} as const;

export type AppIconName = keyof typeof extra | IconName;

export function AppIcon({ name, size = 22, className, fill }: { name: AppIconName | string; size?: number; className?: string; fill?: boolean }) {
  if (name in extra) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
        {extra[name as keyof typeof extra]}
      </svg>
    );
  }
  return <Icon name={iconNames.includes(name as IconName) ? (name as IconName) : "bell"} size={size} className={className} />;
}
