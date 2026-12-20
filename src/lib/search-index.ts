import { services, faqs, audiences, about, steps, coverageAreas, careers, trust, international, technology, organisations, welfare } from "./content";

export type SearchEntry = {
  title: string;
  href: string;
  excerpt: string;
  group: "Pages" | "Services" | "FAQs" | "Who we support" | "Coverage";
  keywords?: string;
};

export const searchIndex: SearchEntry[] = [
  { title: "Home", href: "/", excerpt: "You cannot always be there. We can.", group: "Pages" },
  { title: "About Us", href: "/about", excerpt: about.headline, group: "Pages", keywords: about.paragraphs.join(" ") + " vision mission values" },
  { title: "How It Works", href: "/how-it-works", excerpt: "Reassurance made simple.", group: "Pages", keywords: steps.map((s) => s.title + " " + s.copy).join(" ") },
  { title: "Plans & Pricing", href: "/plans", excerpt: "Peace of mind. Without unnecessary complexity.", group: "Pages", keywords: "price cost subscription essential reassurance enhanced daily connection founding offer launch four week billing stripe pay" },
  { title: "One-off Welfare Checks", href: "/welfare-checks", excerpt: welfare.headline, group: "Pages", keywords: welfare.when.join(" ") + " check on parent unanswered calls" },
  { title: "International Families", href: "/international-families", excerpt: international.headline, group: "Pages", keywords: international.lead + " overseas abroad student" },
  { title: "Organisations & Partnerships", href: "/organisations", excerpt: organisations.headline, group: "Pages", keywords: organisations.partners.map((p) => p.title).join(" ") },
  { title: "Our Technology — AngelCheck Connect", href: "/technology", excerpt: technology.headline, group: "Pages", keywords: "app connect family portal visitor app summaries " + technology.family.join(" ") },
  { title: "Trust & Safeguarding", href: "/trust-and-safeguarding", excerpt: trust.headline, group: "Pages", keywords: "dbs vetted training uniform photo id verified visit body-worn camera privacy " + trust.training.join(" ") },
  { title: "Careers", href: "/careers", excerpt: careers.headline, group: "Pages", keywords: "jobs work visitor pay £15.50 apply recruitment" },
  { title: "FAQs", href: "/faqs", excerpt: "Frequently asked questions.", group: "Pages" },
  { title: "Contact Us", href: "/contact", excerpt: "Your peace of mind starts with a conversation.", group: "Pages", keywords: "email phone enquiry hello" },
  { title: "Book & pay online", href: "/book", excerpt: "Choose a plan or visit and pay securely with Stripe.", group: "Pages", keywords: "buy purchase book pay card stripe checkout subscribe" },
  { title: "Arrange a Visit", href: "/arrange-a-visit", excerpt: "Tell us what you need and our team will help.", group: "Pages", keywords: "book enquiry start" },
  ...services.map((s) => ({ title: s.title, href: s.href, excerpt: s.headline, group: "Services" as const, keywords: s.copy })),
  ...audiences.map((a) => ({ title: a.title, href: a.href, excerpt: a.copy, group: "Who we support" as const })),
  ...faqs.map((f, i) => ({ title: f.q, href: `/faqs#faq-${i}`, excerpt: f.a, group: "FAQs" as const })),
  ...coverageAreas.map((c) => ({ title: `Coverage: ${c}`, href: `/contact?area=${encodeURIComponent(c)}#coverage`, excerpt: `Planned initial coverage includes ${c}, subject to phased staffing.`, group: "Coverage" as const })),
];

export function searchSite(q: string, limit = 12): SearchEntry[] {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return [];
  const scored = searchIndex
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
