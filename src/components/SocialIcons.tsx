// Simple brand marks for social links (drawn here, no icon library).
export function SocialIcon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  switch (name) {
    case "Facebook":
      return (
        <svg {...common} fill="currentColor">
          <path d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3.1Z" />
        </svg>
      );
    case "Instagram":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="3.9" />
          <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "LinkedIn":
      return (
        <svg {...common} fill="currentColor">
          <path d="M5.2 8.6h3v10.2h-3V8.6Zm1.5-4.8a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5ZM10.1 8.6H13v1.4h.1c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.6 2 3.6 4.6v5.8h-3v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7v5.2h-3V8.6Z" />
        </svg>
      );
    case "YouTube":
      return (
        <svg {...common} fill="currentColor">
          <path d="M21.2 8.2a2.6 2.6 0 0 0-1.8-1.8C17.8 6 12 6 12 6s-5.8 0-7.4.4a2.6 2.6 0 0 0-1.8 1.8C2.4 9.8 2.4 12 2.4 12s0 2.2.4 3.8a2.6 2.6 0 0 0 1.8 1.8C6.2 18 12 18 12 18s5.8 0 7.4-.4a2.6 2.6 0 0 0 1.8-1.8c.4-1.6.4-3.8.4-3.8s0-2.2-.4-3.8ZM10.1 14.6V9.4l4.6 2.6-4.6 2.6Z" />
        </svg>
      );
    case "TikTok":
      return (
        <svg {...common} fill="currentColor">
          <path d="M16.6 3h-3.1v12.2a2.7 2.7 0 1 1-2.7-2.7c.3 0 .5 0 .8.1V9.5a5.8 5.8 0 1 0 5 5.7V9.1a7.3 7.3 0 0 0 4.1 1.3V7.3a4.2 4.2 0 0 1-4.1-4.3Z" />
        </svg>
      );
    case "X":
      return (
        <svg {...common} fill="currentColor">
          <path d="M17.5 3.5h3l-6.6 7.5 7.8 9.5h-6.1l-4.8-5.9-5.4 5.9h-3l7-7.9L1.9 3.5h6.2l4.3 5.4 5.1-5.4Zm-1 15.3h1.7L7.6 5.1H5.8l10.7 13.7Z" />
        </svg>
      );
    case "WhatsApp":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M4 20l1.2-3.9A8 8 0 1 1 8 19z" />
          <path d="M9.3 8.6c.2 2.6 2.9 5.4 5.6 5.8l1.1-1.2-1.6-.9-.8.8c-1-.4-2-1.4-2.4-2.4l.8-.8-.9-1.6z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "Threads":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
          <path d="M16.5 11.2c-.4-2.6-2-3.9-4.3-3.9-2.6 0-4.2 1.9-4.2 4.7s1.6 4.7 4.2 4.7c2.2 0 3.6-1.3 3.6-3.1 0-2-1.8-2.8-4.2-2.6-1.8.1-2.8 1-2.7 2.1.1 1 1 1.6 2.1 1.6 2 0 3.3-1.3 3.4-4.6 0-4-2.3-6.6-6-6.6S4 6.1 4 12s2.5 8.5 7.8 8.5c3.1 0 5.4-1.1 6.7-3.3" />
        </svg>
      );
    case "Pinterest":
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 2.5a9.5 9.5 0 0 0-3.5 18.3c0-.8 0-1.8.2-2.6l1.2-5.2s-.3-.6-.3-1.5c0-1.4.8-2.5 1.9-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.5-.2 1 .5 1.9 1.6 1.9 1.9 0 3.1-2.4 3.1-5.3 0-2.2-1.5-3.8-4.1-3.8-3 0-4.8 2.2-4.8 4.7 0 .9.3 1.5.7 2 .2.2.2.3.1.6l-.2.9c-.1.3-.3.4-.6.3-1.4-.6-2-2.1-2-3.8 0-2.8 2.4-6.2 7.1-6.2 3.8 0 6.3 2.8 6.3 5.7 0 3.9-2.2 6.8-5.4 6.8-1.1 0-2.1-.6-2.4-1.2l-.7 2.6c-.2.9-.7 1.8-1.1 2.5A9.5 9.5 0 1 0 12 2.5Z" />
        </svg>
      );
    case "Email":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
          <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
          <path d="m4.5 7 7.5 6 7.5-6" />
        </svg>
      );
    case "Phone":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M7.2 3.8 9.6 4l1.2 3.5-1.7 1.3a10 10 0 0 0 6.1 6.1l1.3-1.7 3.5 1.2.2 2.4a2 2 0 0 1-2.2 2C10.5 18.5 5.5 13.5 5.2 6a2 2 0 0 1 2-2.2Z" />
        </svg>
      );
    default:
      // Any other website: a simple globe.
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c2.3 2.3 3.4 5.1 3.4 8.5s-1.1 6.2-3.4 8.5c-2.3-2.3-3.4-5.1-3.4-8.5s1.1-6.2 3.4-8.5Z" />
        </svg>
      );
  }
}

