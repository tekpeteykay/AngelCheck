import type { Content } from "./cms/defaults";
import type { T } from "./i18n/translate";
import { plain } from "@/components/Rich";

export type SearchEntry = {
  title: string;
  href: string;
  excerpt: string;
  group: "Pages" | "Services" | "FAQs" | "Who we support" | "Coverage";
  keywords?: string;
};

/** Built from live CMS content in the page's language, so search always matches what the site says. */
export function buildSearchIndex(c: Content, tr: T): SearchEntry[] {
  const p = (t: string) => plain(t);
  return [
    { title: tr("Home"), href: "/", excerpt: `${c.home.hero.line1} ${c.home.hero.line2}`, group: "Pages" },
    { title: tr("About Us"), href: "/about", excerpt: c.about.hero.title, group: "Pages", keywords: c.about.story.paragraphs.join(" ") + " vision mission values" },
    { title: tr("How It Works"), href: "/how-it-works", excerpt: c.howItWorks.hero.title, group: "Pages", keywords: c.shared.steps.map((s) => s.title + " " + s.copy).join(" ") },
    { title: tr("Plans & Pricing"), href: "/plans", excerpt: c.plans.hero.title, group: "Pages", keywords: "price cost subscription essential reassurance enhanced daily connection founding offer launch four week billing stripe pay" },
    { title: tr("One-off Welfare Checks"), href: "/welfare-checks", excerpt: c.welfare.hero.title, group: "Pages", keywords: c.welfare.when.points.join(" ") + " check on parent unanswered calls" },
    { title: tr("International Families"), href: "/international-families", excerpt: c.international.hero.title, group: "Pages", keywords: c.international.hero.lead + " overseas abroad student" },
    { title: tr("Organisations & Partnerships"), href: "/organisations", excerpt: c.organisations.hero.title, group: "Pages", keywords: c.organisations.partners.items.map((x) => x.title).join(" ") },
    { title: tr("Our Technology — AngelCheck Connect"), href: "/technology", excerpt: c.technology.hero.title, group: "Pages", keywords: "app connect family portal visitor app summaries " + c.technology.apps.family.join(" ") },
    { title: tr("Trust & Safeguarding"), href: "/trust-and-safeguarding", excerpt: c.trust.hero.title, group: "Pages", keywords: "dbs vetted training uniform photo id verified visit body-worn camera privacy " + c.shared.training.join(" ") },
    { title: tr("Careers"), href: "/careers", excerpt: c.careers.hero.title, group: "Pages", keywords: "jobs work visitor apply recruitment" },
    { title: tr("FAQs"), href: "/faqs", excerpt: c.faqs.hero.title, group: "Pages" },
    { title: tr("Stay Safe from Scams"), href: "/stay-safe", excerpt: c.staySafe.hero.lead, group: "Pages", keywords: "scam fraud fake phishing suspicious email text call genuine report bank " + c.staySafe.genuine.title },
    { title: tr("Contact Us"), href: "/contact", excerpt: c.contact.hero.title, group: "Pages", keywords: "email phone enquiry hello" },
    { title: tr("Book & pay online"), href: "/book", excerpt: c.book.hero.lead, group: "Pages", keywords: "buy purchase book pay card stripe checkout subscribe" },
    { title: tr("Arrange a Visit"), href: "/arrange-a-visit", excerpt: c.arrange.hero.lead, group: "Pages", keywords: "book enquiry start" },
    ...c.shared.services.map((s) => ({ title: s.title, href: s.href, excerpt: s.headline, group: "Services" as const, keywords: s.copy })),
    ...c.shared.audiences.map((a) => ({ title: a.title, href: a.href, excerpt: a.copy, group: "Who we support" as const })),
    ...c.shared.faqs.map((f, i) => ({ title: f.q, href: `/faqs#faq-${i}`, excerpt: p(f.a), group: "FAQs" as const })),
    ...c.settings.coverage.areas.map((a) => ({ title: `${tr("Coverage")}: ${a.name}`, href: `/contact?area=${encodeURIComponent(a.name)}#coverage`, excerpt: tr("Planned initial coverage includes {area}, subject to phased staffing.", { area: a.name }), group: "Coverage" as const })),
  ];
}

export function searchSite(index: SearchEntry[], q: string, limit = 12): SearchEntry[] {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return [];
  const scored = index
    .map((e) => {
      const title = e.title.toLowerCase();
      const hay = `${title} ${e.excerpt.toLowerCase()} ${(e.keywords || "").toLowerCase()}`;
      let score = 0;
      for (const t of terms) {
        if (title.includes(t)) score += 5;
        if (hay.includes(t)) score += 2;
        else score -= 3;
      }
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.e);
}
