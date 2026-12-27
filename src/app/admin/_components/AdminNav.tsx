"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useState } from "react";
import { logout } from "../actions";

type Item = { /** Heading the link sits under. */ group?: string; href: string; label: string; icon: string; badge?: number };

const glyph: Record<string, React.ReactNode> = {
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  pen: <path d="M14.5 5.5l4 4M5 19l1-4.2L15.6 5.2a1.4 1.4 0 0 1 2 0l1.2 1.2a1.4 1.4 0 0 1 0 2L9.2 18z" />,
  inbox: <path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.5l1 2h5l1-2H20" />,
  clock: <path d="M12 7v5l3.5 2M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0" />,
  loop: <path d="M5 11a7 7 0 0 1 12.2-3.7L19 9M19 4.5V9h-4.5M19 13a7 7 0 0 1-12.2 3.7L5 15M5 19.5V15h4.5" />,
  card: <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5zM3.5 10h17M7 14.5h4" />,
  tag: <path d="M4 12.6V5h7.6l8 8-7.6 7.6zM8.2 8.6h.01" />,
  image: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM4 16l4.5-4.5 4 4 2.5-2.5L20 18M15.5 9.5h.01" />,
  people: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M16 11a2.5 2.5 0 1 0-1-4.8M17.5 14.6c1.6.5 2.7 1.9 3 4.4" />,
  key: <path d="M14.5 9.5a4 4 0 1 1-1.2-2.8M13.3 6.7 20 13.4V17h-3v-2h-2v-2" />,
  out: <path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9" />,
  shield: <path d="M12 3.5c2.6 1.7 5.2 2.5 7.8 2.5 0 7.4-2.6 11.8-7.8 14.5C6.8 17.8 4.2 13.4 4.2 6c2.6 0 5.2-.8 7.8-2.5zM9 12l2 2 4-4" />,
  pin: <path d="M12 20.5s-6-5.6-6-10.5a6 6 0 1 1 12 0c0 4.9-6 10.5-6 10.5zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z" />,
  sign: <path d="M4 20h16M4.5 15.5c3-1 6.5-9.5 4.5-10.5s-3 6-1.5 9 3.5 1 4.5-1.5c.3 2 1.2 2.5 2.5 1.2.8 1.3 2.5 1.5 5 .3" />,
  site: <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM4 12h16M12 4c2.2 2.2 3.3 4.9 3.3 8s-1.1 5.8-3.3 8c-2.2-2.2-3.3-4.9-3.3-8S9.8 6.2 12 4z" />,
};

export function Glyph({ name, className = "h-[18px] w-[18px]" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {glyph[name]}
    </svg>
  );
}

export function AdminNav({ items, user, storage }: { items: Item[]; user: { name: string; role: string }; storage: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  const links = (
    <>
      <nav className="mt-6 space-y-1">
        {items.map((i, n) => (
          <Fragment key={i.href}>
          {i.group && i.group !== items[n - 1]?.group ? <p className="px-3 pb-1 pt-4 text-[12.5px] font-semibold text-white/60">{i.group}</p> : null}
          <Link
            href={i.href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium transition ${active(i.href) ? "bg-lime-500 text-navy-900" : "text-white/75 hover:bg-white/8 hover:text-white"}`}
          >
            <Glyph name={i.icon} />
            <span className="flex-1">{i.label}</span>
            {i.badge ? <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${active(i.href) ? "bg-navy-900 text-lime-400" : "bg-lime-500 text-navy-900"}`}>{i.badge}</span> : null}
          </Link>
          </Fragment>
        ))}
      </nav>
      <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
        <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-white/70 hover:bg-white/8 hover:text-white">
          <Glyph name="site" /> View website
        </a>
        <Link href="/admin/account" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-white/70 hover:bg-white/8 hover:text-white">
          <Glyph name="key" />
          <span className="min-w-0 flex-1 truncate">
            {user.name} <span className="text-white/40">· {user.role}</span>
          </span>
        </Link>
        <form action={logout}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] text-white/70 hover:bg-white/8 hover:text-white">
            <Glyph name="out" /> Sign out
          </button>
        </form>
        <p className="px-3 pt-2 text-[11.5px] text-white/35">Saving to: {storage}</p>
      </div>
    </>
  );

  return (
    <>
      <div className="sticky top-0 z-40 flex items-center justify-between bg-navy-900 px-4 py-3 lg:hidden">
        <Link href="/admin" className="text-[17px] font-semibold text-white">
          AngelCheck <span className="text-lime-400">admin</span>
        </Link>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white">
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-navy-900 px-4 pb-6 pt-16 lg:hidden">{links}</div> : null}
      <aside className="sticky top-0 hidden h-svh w-[260px] shrink-0 flex-col overflow-y-auto bg-navy-900 px-4 py-6 lg:flex">
        <Link href="/admin" className="px-3 text-[19px] font-semibold text-white">
          AngelCheck <span className="text-lime-400">admin</span>
        </Link>
        {links}
      </aside>
    </>
  );
}
