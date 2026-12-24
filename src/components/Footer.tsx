import Link from "@/components/Link";
import type { Content } from "@/lib/cms/defaults";
import { Rich } from "./Rich";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { CookieSettingsButton } from "./CookieBanner";
import { SocialIcon } from "./SocialIcons";

export function Footer({ settings }: { settings: Content["settings"] }) {
  const { brand, footer } = settings;
  const contacts = settings.contact.emails.filter((c) => c.email);
  const socials = settings.social.links.filter((s) => s.url).map((s) => ({ label: s.network || "Website", href: s.url }));
  return (
    <footer className="p-2 pt-0 sm:p-3 sm:pt-0">
      <div className="arc-deco overflow-hidden rounded-[1.6rem] bg-navy-950 text-white sm:rounded-[2rem]">
        <div className="mx-auto max-w-[1240px] px-6 pb-8 pt-14 sm:px-10 sm:pt-20">
          <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
            <div>
              <Logo variant="dark" src={settings.brand.logo} className="h-9" />
              <p className="mt-6 max-w-sm font-display text-[22px] leading-snug text-white">{brand.tagline}</p>
              <p className="mt-3 max-w-sm text-[14.5px] text-white/60">{brand.closing}</p>
              <div className="mt-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">{footer.socialTitle}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {socials.map((s, n) => (
                    <li key={n}>
                      <a
                        href={s.href}
                        target={s.href.startsWith("mailto:") || s.href.startsWith("tel:") ? undefined : "_blank"}
                        rel="noopener noreferrer"
                        aria-label={`${brand.name} on ${s.label}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-lime-500 hover:text-navy-900"
                      >
                        <SocialIcon name={s.label} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <ul className="mt-7 space-y-2.5 text-[14.5px]">
                {contacts.map((c) => (
                  <li key={c.email} className="flex items-center gap-3 text-white/75">
                    <Icon name="mail" size={18} className="shrink-0 text-lime-400" />
                    <span className="text-white/45">{c.label}:</span>
                    <a href={`mailto:${c.email}`} className="hover:text-lime-400">{c.email}</a>
                  </li>
                ))}
                {footer.contactLines.filter(Boolean).map((line, n) => (
                  <li key={n} className="flex items-center gap-3 text-white/75">
                    <Icon name="pin" size={18} className="text-lime-400" />
                    <span><Rich text={line} linkClassName="hover:text-lime-400" /></span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-10">
              {footer.columns.map((col, n) => (
                <FooterCol key={n} title={col.title} links={col.links} />
              ))}
            </div>
          </div>

          <div className="mt-14 grid gap-4 rounded-[1.4rem] bg-white/[0.05] p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-lime-500 text-navy-900">
              <Icon name="alert" size={20} />
            </span>
            <p className="text-[14.5px] text-white/80 [&_strong]:text-white">
              <Rich text={footer.emergency} linkClassName="font-semibold text-lime-400" />
            </p>
          </div>

          <div className="mt-10 flex flex-col gap-6 border-t border-white/10 pt-8 text-[13px] text-white/50 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <p>© {new Date().getFullYear()} {footer.copyright}</p>
              {footer.companyDetails ? <p><Rich text={footer.companyDetails} /></p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <CookieSettingsButton label={footer.cookieButton} />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime-400">{title}</p>
      <ul className="mt-5 space-y-3">
        {links.filter((l) => l.label && l.href).map((l) => (
          <li key={l.href + l.label}>
            <Link href={l.href} className="text-[14.5px] text-white/75 transition hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
