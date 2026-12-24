import Link from "@/components/Link";
import { Fragment, type ReactNode } from "react";

/**
 * Renders CMS text. Supports [link text](/path), **bold** and line breaks.
 * Plain text from the editor never becomes HTML, so it is always safe.
 */
export function Rich({ text, linkClassName = "font-semibold underline underline-offset-2", newTab = false }: { text: string | undefined | null; linkClassName?: string; newTab?: boolean }) {
  if (!text) return null;
  const lines = text.split(/\n/);
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 ? <br /> : null}
          {inline(line, linkClassName, newTab)}
        </Fragment>
      ))}
    </>
  );
}

function inline(s: string, linkClassName: string, newTab = false): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1] !== undefined) {
      const href = safeHref(m[2]);
      const label = m[1];
      if (!href) out.push(label);
      else if (href.startsWith("/") || href.startsWith("#")) out.push(<Link key={n++} href={href} className={linkClassName} {...(newTab ? { target: "_blank" } : {})}>{label}</Link>);
      else out.push(<a key={n++} href={href} className={linkClassName} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</a>);
    } else {
      out.push(<strong key={n++}>{m[3]}</strong>);
    }
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export function safeHref(href: string | undefined | null): string | null {
  if (!href) return null;
  const h = href.trim();
  if (/^(\/|#|https?:\/\/|mailto:|tel:)/i.test(h)) return h;
  return null;
}

/** Strip the markup for places that need plain text (e.g. meta tags, search). */
export function plain(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");
}
