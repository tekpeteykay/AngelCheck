// All public website copy for AngelCheck, taken from the client-approved
// "AngelCheck Website Information" brief. Edit copy here (or via Supabase
// for plans/prices) rather than inside components.

export const brand = {
  name: "AngelCheck",
  tagline: "You cannot always be there. We can.",
  heroLine1: "You cannot always be there.",
  heroLine2: "We can.",
  heroSub:
    "Professional wellbeing visits, meaningful companionship and family reassurance — helping the people you love live independently, stay connected and feel supported.",
  strap: "Compassionate people. Professional standards. Meaningful connections.",
  positioning: [
    "Every visit has a purpose.",
    "Every connection has meaning.",
    "Every person matters.",
  ],
  closing: "Compassion without distance.",
  region: "West Midlands, United Kingdom",
};

export const contacts = [
  { label: "General, visits & partnerships", email: "hello@angelcheck.org" },
  { label: "Careers", email: "careers@angelcheck.org" },
];

export type NavItem = { label: string; href: string; desc?: string };
export type NavGroup = { label: string; href?: string; items?: NavItem[] };

export const nav: NavGroup[] = [
  { label: "Home", href: "/" },
  {
    label: "About",
    items: [
      { label: "About Us", href: "/about", desc: "Our story, vision and values" },
      { label: "How It Works", href: "/how-it-works", desc: "Reassurance made simple" },
      { label: "Trust & Safeguarding", href: "/trust-and-safeguarding", desc: "Because trust is everything" },
      { label: "Our Technology", href: "/technology", desc: "AngelCheck Connect" },
      { label: "Careers", href: "/careers", desc: "Join the AngelCheck team" },
    ],
  },
  {
    label: "Services",
    items: [
      { label: "All Services", href: "/services", desc: "Whatever the distance" },
      { label: "Regular Wellbeing Visits", href: "/services/regular-wellbeing-visits", desc: "A reassuring presence" },
      { label: "Companionship", href: "/services/companionship", desc: "Someone to talk to" },
      { label: "One-off Welfare Checks", href: "/welfare-checks", desc: "When you are concerned" },
      { label: "Independent Living Support", href: "/services/independent-living", desc: "Your life. Your choices." },
    ],
  },
  { label: "Plans & Pricing", href: "/plans" },
  { label: "Book Online", href: "/book" },
  {
    label: "Families",
    items: [
      { label: "International Families", href: "/international-families", desc: "Distance is not disconnection" },
      { label: "Organisations", href: "/organisations", desc: "Partnerships and programmes" },
      { label: "Careers", href: "/careers", desc: "Make a difference" },
    ],
  },
  { label: "FAQs", href: "/faqs" },
  { label: "Contact", href: "/contact" },
];

export const audiences = [
  {
    key: "older-adults",
    title: "Older adults",
    copy: "Helping people maintain independence, dignity and social connections.",
    href: "/services/regular-wellbeing-visits",
    icon: "teacup",
  },
  {
    key: "living-alone",
    title: "People living alone",
    copy: "Companionship, regular human contact and reassurance.",
    href: "/services/companionship",
    icon: "door",
  },
  {
    key: "students",
    title: "Students and young adults (18+)",
    copy: "Agreed wellbeing support for adults living away from their families.",
    href: "/international-families",
    icon: "cap",
  },
  {
    key: "overseas",
    title: "Families overseas",
    copy: "Helping families remain connected to their loved ones in the UK.",
    href: "/international-families",
    icon: "globe",
  },
  {
    key: "recovering",
    title: "People recovering at home",
    copy: "Non-medical companionship and agreed practical support where suitable.",
    href: "/services/independent-living",
    icon: "sprout",
  },
  {
    key: "organisations",
    title: "Organisations",
    copy: "Professional wellbeing support for communities, residents and service users.",
    href: "/organisations",
    icon: "blocks",
  },
] as const;

export type Service = {
  slug: string;
  href: string;
  title: string;
  short: string;
  headline: string;
  copy: string;
  cta: string;
  ctaHref: string;
  icon: string;
  image: string;
  imageAlt: string;
  /** Photo for the card grids, where rows of uniforms look repetitive. Empty uses `image`. */
  cardImage?: string;
  cardImageAlt?: string;
  tag: string;
  points?: string[];
};

export const services: Service[] = [
  {
    slug: "regular-wellbeing-visits",
    href: "/services/regular-wellbeing-visits",
    title: "Regular wellbeing visits",
    short: "Wellbeing Visits",
    headline: "A friendly face. A meaningful conversation. A reassuring presence.",
    copy: "Scheduled visits for companionship, general wellbeing observations, identification of concerns and agreed non-medical support.",
    cta: "Arrange Regular Visits",
    ctaHref: "/arrange-a-visit?service=regular-visits",
    icon: "calendarHeart",
    image: "/images/regular-wellbeing-check.jpg",
    imageAlt: "An AngelCheck visitor sitting with an older man in his living room",
    tag: "Scheduled",
    points: [
      "Consistent visitor where practicable",
      "General wellbeing observations",
      "Identification and escalation of concerns",
      "Authorised updates for the people you choose",
    ],
  },
  {
    slug: "companionship",
    href: "/services/companionship",
    title: "Companionship and social connection",
    short: "Companionship",
    headline: "Because everyone deserves someone to talk to.",
    copy: "Share a cup of tea, enjoy a walk, read together or engage in hobbies, subject to suitability and agreed arrangements.",
    cta: "Find a Companion",
    ctaHref: "/arrange-a-visit?service=companionship",
    icon: "teacup",
    image: "/images/neighbourhood-walk.jpg",
    imageAlt: "An AngelCheck visitor walking arm in arm with an older man through his neighbourhood",
    cardImage: "/images/smiling-client-at-home.jpg",
    cardImageAlt: "An older man smiling on his sofa at home",
    tag: "Connection",
    points: [
      "A cup of tea and a proper conversation",
      "Walks, reading and shared hobbies",
      "Regular human contact to reduce isolation",
      "Arranged around preferences and suitability",
    ],
  },
  {
    slug: "welfare-checks",
    href: "/welfare-checks",
    title: "One-off welfare checks",
    short: "Welfare Checks",
    headline: "When you are concerned and cannot get there yourself.",
    copy: "Request an appropriately assessed non-emergency contact attempt at a known address.",
    cta: "Request a Welfare Check",
    ctaHref: "/welfare-checks#request",
    icon: "doorbell",
    image: "/images/one-off-wellbeing-check.jpg",
    imageAlt: "An AngelCheck visitor checking in on an older man at his front door",
    tag: "Non-emergency",
  },
  {
    slug: "independent-living",
    href: "/services/independent-living",
    title: "Independent living support",
    short: "Independent Living",
    headline: "Your life. Your choices. A little support when you need it.",
    copy: "Practical, non-personal support to help maintain everyday routines, confidence and independence.",
    cta: "Explore Independent Living",
    ctaHref: "/arrange-a-visit?service=independent-living",
    icon: "keyhouse",
    image: "/images/independent-living-support.jpg",
    imageAlt: "An AngelCheck visitor keeping an older man company as he prepares vegetables in his kitchen",
    cardImage: "/images/cooking-at-home.jpg",
    cardImageAlt: "A woman smiling as she cooks in her own kitchen",
    tag: "Everyday routines",
    points: [
      "Help keeping everyday routines on track",
      "Practical, non-personal support",
      "Confidence to keep living life your way",
      "Reviewed as circumstances change",
    ],
  },
  {
    slug: "international",
    href: "/international-families",
    title: "International family reassurance",
    short: "International Families",
    headline: "Thousands of miles apart. Still connected.",
    copy: "Agreed professional visits and authorised updates for families overseas with loved ones in the UK.",
    cta: "Stay Connected from Abroad",
    ctaHref: "/international-families",
    icon: "globe",
    image: "/images/international-family-reassurance.jpg",
    imageAlt: "An AngelCheck visitor helping an older woman use a tablet at home",
    tag: "Across borders",
  },
  {
    slug: "organisations",
    href: "/organisations",
    title: "Corporate and institutional wellbeing",
    short: "Organisations",
    headline: "Stronger communities through meaningful human support.",
    copy: "Flexible programmes for local authorities, universities, housing associations, charities and other organisations.",
    cta: "Partner With AngelCheck",
    ctaHref: "/organisations#partner",
    icon: "blocks",
    image: "/images/corporate-and-institutional-wellbeing.jpg",
    imageAlt: "An AngelCheck team member talking with partners around a meeting table",
    cardImage: "/images/community-hands-together.jpg",
    cardImageAlt: "A diverse group of people joining hands over a table",
    tag: "Partnerships",
  },
];

export const phaseOneScope =
  "Non-clinical support only. No bathing, dressing, toileting, no medication administration or clinical treatment. Future regulated personal care is a separate phase and cannot start before required registration and readiness.";

export const emergencyNotice =
  "AngelCheck is not an emergency response service, police service or missing-person investigation agency. If someone may be in immediate danger, call 999. For non-emergency police assistance call 101; do not delay a missing-person report. We cannot force entry, trace people, or disclose whereabouts without a lawful basis.";

export const about = {
  headline: "More than a visit. A meaningful difference.",
  paragraphs: [
    "AngelCheck was founded on a simple but powerful belief: no one should feel forgotten simply because the people who love them cannot always be physically present.",
    "Modern life has changed the way families live. Children move away from home, careers take people across continents, and more individuals live independently. Yet the need for human connection, reassurance and companionship remains unchanged.",
    "AngelCheck exists to meet that need. We bring together compassionate people, professional standards and secure technology to deliver personalised, non-medical wellbeing services that respect dignity and promote independent living. We are not here to take over people’s lives. We are here to help them continue living their lives with confidence.",
  ],
  vision:
    "To become one of the UK’s most trusted providers of professional wellbeing visits, independent living support and family reassurance services.",
  mission:
    "To strengthen human connection, reduce social isolation and provide dependable wellbeing support to individuals and families, regardless of geographical distance.",
  values: [
    { title: "Compassion", copy: "Kindness and understanding." },
    { title: "Integrity", copy: "Honest, responsible conduct." },
    { title: "Dignity", copy: "Respect for choices, privacy and independence." },
    { title: "Reliability", copy: "Commitments taken seriously." },
    { title: "Safety", copy: "Safeguarding at the heart of delivery." },
    { title: "Innovation", copy: "Technology strengthens human connection." },
    { title: "Excellence", copy: "Continuous improvement." },
  ],
  status: "AngelCheck is being developed. Services are launching in phases across selected West Midlands areas.",
};

export const intro = {
  headline: "Life gets busy. Distance gets in the way. Love never stops.",
  paragraphs: [
    "Perhaps you live hundreds of miles away from your parents. Perhaps work, family commitments or geographical distance prevent you from visiting someone as often as you would like.",
    "Perhaps someone you love lives alone, and you simply want the reassurance that someone is checking in on them. That is where AngelCheck comes in.",
    "Through professional wellbeing visits, meaningful companionship and authorised family updates, we provide a trusted human presence when you cannot be there yourself.",
  ],
  close: "Because peace of mind should not depend on how close you live.",
};

export const steps = [
  {
    title: "Tell us about your needs",
    copy: "Explain who requires support, their circumstances and what you hope to achieve.",
  },
  {
    title: "We personalise your service",
    copy: "Assess suitability, agree support and recommend a visit or subscription plan.",
  },
  {
    title: "Meet your AngelCheck visitor",
    copy: "An appropriately trained and vetted team member delivers the agreed service.",
  },
  {
    title: "Receive meaningful reassurance",
    copy: "Authorised individuals receive relevant updates through secure reporting.",
  },
  {
    title: "Stay connected",
    copy: "Review needs and adapt the service as circumstances change.",
  },
];

export const welfare = {
  headline: "Haven’t heard from someone you love?",
  lead: "An unanswered telephone call. An unread message. An unusual period of silence. Sometimes, all you want is someone trustworthy to check in.",
  body: "AngelCheck provides professional, non-emergency welfare visits for situations where you are concerned about someone’s wellbeing but are unable to visit them yourself.",
  when: [
    "An elderly parent has not responded to your calls.",
    "A relative living alone has become unusually difficult to contact.",
    "You live overseas and are concerned about a family member in the UK.",
    "An adult student or visitor has unexpectedly stopped communicating.",
    "Someone recovering at home may benefit from a wellbeing visit.",
    "You have another legitimate welfare concern.",
  ],
  during: [
    "Our team assesses the request, verifies the information provided and determines whether a visit is appropriate. Where accepted, an AngelCheck visitor attends the agreed known address, attempts to make contact, observes relevant wellbeing concerns and follows our safeguarding and escalation procedures.",
    "An appropriate outcome update is provided to the authorised requester, subject to privacy, consent and legal requirements. The adult may decline contact or information sharing. We cannot guarantee that anyone will answer, or that contact will establish their safety.",
  ],
};

export const international = {
  headline: "Distance should never mean disconnection.",
  lead: "You may live in Africa, Asia, Australia, South or North America, Europe or anywhere else in the world. Your loved one may be studying, working, recovering or living independently in the United Kingdom.",
  body: "AngelCheck’s international family reassurance service is designed to help families stay connected through agreed professional visits and authorised wellbeing updates.",
  groups: [
    { title: "Parents of international adult students", copy: "Pre-agreed check-ins and appropriate reassurance." },
    { title: "Families with older relatives in the UK", copy: "Regular companionship and wellbeing support." },
    { title: "Professionals working overseas", copy: "Scheduled visits to loved ones." },
    { title: "Families supporting recovery", copy: "Non-medical support and companionship." },
    { title: "Relatives unable to travel", copy: "A trusted local presence." },
  ],
  includes: [
    "Scheduled visits and a consistent visitor where practicable.",
    "Personalised wellbeing arrangements and advance agreement with the adult receiving support.",
    "Authorised digital visit summaries and appropriate concern escalation.",
    "Customer support, agreed emergency contacts, communication preferences and optional visit credits.",
  ],
  close: "Across borders. Across time zones. Closer to the people you love.",
  phase:
    "International subscription plans open after our initial pilot. One-off welfare visits come first, and you can register your interest in international plans today.",
};

export const technology = {
  headline: "Human compassion. Intelligent technology.",
  lead: "We believe technology should bring families closer together, not replace the human relationships that matter most.",
  body: "AngelCheck Connect is our proposed digital platform designed to make wellbeing support more transparent, accessible and reassuring. Authorised customers will be invited to download the app and register securely when available. A secure web option is planned for the initial pilot and for people unable to use the app.",
  family: [
    "Visit notifications and upcoming schedules",
    "Selective, approved wellbeing summaries",
    "Service enquiries and customer support",
    "Subscription management and secure sign-in",
    "Permission-based access only",
  ],
  staff: [
    "Assigned visit schedules and mobile check-in/out",
    "Structured wellbeing questionnaires and internal notes",
    "Employee arrival selfie where appropriate; location and timestamp",
    "Incident reporting, escalation and check-out",
    "Role-based permissions; supervisory approval of summaries",
  ],
  privacy:
    "Families receive relevant, authorised information only. Payment does not automatically confer access to private records. The system separates confidential internal records from approved summaries; video is not routinely available in the family app.",
};

export const trust = {
  headline: "Because trust is everything.",
  commitments: [
    { title: "Safety first", copy: "Safeguarding and risk assessment at the heart of operations.", icon: "shieldLeaf" },
    { title: "Professional people", copy: "Appropriately vetted, trained and competency-assessed visitors.", icon: "badge" },
    { title: "Verified visits", copy: "Documented procedures to improve attendance accountability.", icon: "pinCheck" },
    { title: "Privacy", copy: "Responsible handling of information and authorised reporting.", icon: "lockHeart" },
    { title: "Personalised support", copy: "Services shaped around preferences and circumstances.", icon: "thread" },
    { title: "Reassurance across borders", copy: "Agreed local support for overseas families.", icon: "globe" },
    { title: "Accountability", copy: "Service reviews and clear escalation procedures.", icon: "ladder" },
    { title: "Dignity and independence", copy: "Support without unnecessarily taking control of people’s lives.", icon: "sprout" },
  ],
  peopleHeadline: "Good people. Exceptional standards.",
  people: [
    "Our people are at the heart of AngelCheck. We aim to recruit individuals with empathy, maturity, integrity, professionalism and a genuine commitment to improving the lives of others.",
    "Our development framework covers safeguarding adults, communication, professional boundaries, confidentiality, lone working, first aid and emergency response, dementia awareness, digital reporting and practical competency assessment. Staff complete applicable vetting, training and sign-off before lone deployment.",
  ],
  training: [
    "Safeguarding adults",
    "Communication",
    "Professional boundaries",
    "Confidentiality",
    "Lone working",
    "First aid & emergency response",
    "Dementia awareness",
    "Digital reporting",
    "Competency assessment",
  ],
  verified: [
    "Visitors wear branded uniforms and photo identification. Where justified, employees use app-based arrival selfies at the entrance, GPS/time check-in and departure confirmation alongside a structured report. A selfie alone does not prove a visit took place; a safe alternative is available when photography is unsuitable.",
    "For specifically risk-assessed higher-risk assignments, approved body-worn cameras may be used under strict privacy and activation procedures; not continuous routine recording. Audio is off by default. Footage is securely restricted and disclosed only where lawful and justified.",
  ],
};

export const organisations = {
  headline: "Building healthier, more connected communities.",
  lead: "AngelCheck aims to work with organisations seeking innovative, flexible and person-centred wellbeing support. Our model complements existing community, housing, educational and social support services.",
  partners: [
    { title: "Local authorities", copy: "Commissioned preventative wellbeing and companionship visits." },
    { title: "Housing associations", copy: "Resident wellbeing and tenancy-related support." },
    { title: "Universities", copy: "Agreed adult student wellbeing services." },
    { title: "International student agencies", copy: "Family reassurance arrangements." },
    { title: "Charities", copy: "Community wellbeing programmes." },
    { title: "Retirement communities", copy: "Companionship and independent living support." },
    { title: "Employers", copy: "Family wellbeing support as an employee benefit." },
    { title: "Private healthcare organisations", copy: "Non-clinical companionship and recovery support." },
  ],
  offer:
    "Flexible service arrangements, professional reporting, agreed performance measures, safeguarding procedures and scalable delivery. We welcome discussions about pilots, commissioned services, referral partnerships and longer-term contracts.",
};

export const careers = {
  headline: "Don’t just find a job. Make a difference.",
  lead: "Are you compassionate, dependable and passionate about making a difference? We are building a professional team that shares our commitment to dignity and excellence.",
  benefits: [
    "Structured induction",
    "Professional uniforms",
    "Flexible working, subject to operational needs",
    "Development opportunities",
    "Supportive supervision",
    "Paid eligible inter-client travel time",
  ],
  seek: [
    "Communication skills",
    "Emotional intelligence",
    "Reliability",
    "Confidentiality",
    "Genuine compassion",
  ],
  seekNote: "Relevant experience is desirable.",
};

export const faqs = [
  {
    q: "What exactly does AngelCheck do?",
    a: "Non-medical wellbeing visits, companionship, practical independent living support, assessed welfare checks and family reassurance.",
  },
  {
    q: "Is AngelCheck a homecare agency?",
    a: "The initial service excludes regulated personal care, including planned bathing, dressing and toileting assistance. Future regulated care requires appropriate registration.",
  },
  {
    q: "Can I arrange visits for my elderly parents?",
    a: "Yes, subject to agreement, suitability and applicable capacity and consent arrangements.",
  },
  {
    q: "Can I book from outside the UK?",
    a: "You can enquire from overseas about loved ones in our UK service areas. Pre-registered plans are planned after the pilot.",
  },
  {
    q: "What if I cannot contact someone?",
    a: "Request an assessed non-emergency visit. If immediate danger is suspected, call 999; suspected missing-person concerns should be reported promptly to police.",
  },
  {
    q: "Will I receive a report after every visit?",
    a: "Appropriate selective updates follow agreed permissions and lawful sharing arrangements. A payer has no automatic right to private information.",
  },
  {
    q: "Are your staff DBS checked?",
    a: "The recruitment framework includes the level of DBS check for which each role is legally eligible, before independent deployment.",
  },
  {
    q: "Can I request the same visitor?",
    a: "We aim for continuity where practicable, but holidays and availability may require alternatives.",
  },
  {
    q: "Can staff help with medication?",
    a: "No medication administration or management is included in Phase 1.",
  },
  {
    q: "What happens if a visitor identifies a serious concern?",
    a: "Staff follow safeguarding and escalation procedures, including appropriate emergency or professional referrals.",
  },
  {
    q: "Can I cancel my subscription?",
    a: "Yes, according to agreed terms and statutory consumer cancellation rights.",
  },
  {
    q: "Where does AngelCheck operate?",
    a: "Initial coverage is planned for selected West Midlands areas. Confirm availability before booking.",
  },
  {
    q: "Do you operate 24 hours a day?",
    a: "Visits and support are subject to published hours. We are not a 24-hour emergency service.",
  },
  {
    q: "Do visitors record inside people’s homes?",
    a: "No routine recording. Approved body-worn video may be considered only for separately justified higher-risk circumstances.",
  },
  {
    q: "Must I download the app?",
    a: "Authorised customers will be invited to download AngelCheck Connect when operational. A secure web alternative is planned.",
  },
];

export const coverageAreas = [
  "Dudley",
  "Stourbridge",
  "Halesowen",
  "Birmingham",
  "Sandwell",
  "Wolverhampton",
  "Walsall",
  "Solihull",
];

export const headlines = [
  "Because someone you love matters.",
  "When you can’t be near, we’re here.",
  "Independent living. Connected families.",
  "Life takes us places. Love keeps us connected.",
  "Everyone deserves to feel remembered.",
  "A little more connection. A little more peace of mind.",
  "Compassion delivered. Reassurance shared.",
  "Supporting independence. Strengthening connections.",
];

export const enquiryServices = [
  { value: "regular-visits", label: "Regular wellbeing visits" },
  { value: "companionship", label: "Companionship" },
  { value: "welfare-check", label: "One-off welfare check" },
  { value: "independent-living", label: "Independent living support" },
  { value: "international-plan", label: "International family plan" },
  { value: "partnership", label: "Partnership" },
  { value: "careers", label: "Careers" },
  { value: "general", label: "General enquiry" },
];

export const relationships = [
  { value: "myself", label: "Myself" },
  { value: "parent-relative", label: "Parent / relative" },
  { value: "adult-student", label: "Adult student" },
  { value: "friend", label: "Friend" },
  { value: "organisation", label: "Organisation" },
  { value: "other", label: "Other" },
];

export const footer = {
  services: [
    { label: "Wellbeing Visits", href: "/services/regular-wellbeing-visits" },
    { label: "Companionship", href: "/services/companionship" },
    { label: "Welfare Checks", href: "/welfare-checks" },
    { label: "Independent Living", href: "/services/independent-living" },
    { label: "International Families", href: "/international-families" },
  ],
  company: [
    { label: "About Us", href: "/about" },
    { label: "How It Works", href: "/how-it-works" },
    { label: "Our Technology", href: "/technology" },
    { label: "Partnerships", href: "/organisations" },
    { label: "Careers", href: "/careers" },
    { label: "Plans & Pricing", href: "/plans" },
    { label: "Book Online", href: "/book" },
    { label: "FAQs", href: "/faqs" },
    { label: "Stay Safe from Scams", href: "/stay-safe" },
    { label: "Contact Us", href: "/contact" },
  ],
  legal: [
    { label: "Privacy Policy", href: "/legal/privacy-policy" },
    { label: "Cookie Policy", href: "/legal/cookie-policy" },
    { label: "Terms & Conditions", href: "/legal/terms-and-conditions" },
    { label: "Safeguarding Statement", href: "/legal/safeguarding-statement" },
    { label: "Complaints Procedure", href: "/legal/complaints-procedure" },
    { label: "Accessibility Statement", href: "/legal/accessibility-statement" },
    { label: "Cancellation Policy", href: "/legal/cancellation-policy" },
  ],
  social: [
    // Placeholder handles: confirm the real accounts before launch (or set the env vars).
    { label: "Facebook", href: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "https://www.facebook.com/angelcheckuk" },
    { label: "Instagram", href: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "https://www.instagram.com/angelcheckuk" },
    { label: "LinkedIn", href: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN || "https://www.linkedin.com/company/angelcheckuk" },
    { label: "YouTube", href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE || "https://www.youtube.com/@angelcheckuk" },
  ],
};
