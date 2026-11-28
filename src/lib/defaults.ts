// Default settings. Everything here is editable from Admin → Settings / Header / Footer.

export type NavLink = { label: string; href: string; description?: string; icon?: string; children?: NavLink[] };

export type SiteSettings = {
  name: string;
  tagline: string;
  logo: string;
  logoLight: string;
  favicon: string;
  phone: string;
  phoneDisplay: string;
  whatsapp: string;
  whatsappMessage: string;
  emailGeneral: string;
  emailVisa: string;
  address: string;
  poBox: string;
  mapUrl: string;
  mapEmbed: string;
  hours: string;
  hoursClosed: string;
  social: { facebook: string; instagram: string; youtube: string; twitter: string; linkedin: string; tiktok: string };
  colors: { gold: string; goldLight: string; ink: string; sand: string };
  showWhatsappButton: boolean;
  showMobileBar: boolean;
  showPreloader: boolean;
  headScripts: string;
  bodyScripts: string;
  seo: { titleTemplate: string; defaultTitle: string; description: string; keywords: string; ogImage: string; googleVerification?: string; bingVerification?: string };
};

export type MegaMenu = {
  enabled: boolean;
  attachTo: string; // the menu item (by its link) that opens the big panel, e.g. /services
  eyebrow: string;
  title: string;
  text: string;
  bullets: string; // one per line
  groups: { title: string; links: NavLink[] }[];
  calculatorLabel: string;
  calculatorHref: string;
  allLabel: string;
  allHref: string;
};

export type HeaderSettings = {
  topbar: { enabled: boolean; text: string; linkLabel: string; linkHref: string };
  menu: NavLink[];
  cta: { label: string; href: string };
  showLogin: boolean;
  mega: MegaMenu;
};

export type FooterSettings = {
  about: string;
  columns: { title: string; links: NavLink[] }[];
  ctaTitle: string;
  ctaHighlight: string;
  ctaButton: { label: string; href: string };
  newsletter: { enabled: boolean; title: string; text: string };
  copyright: string;
  disclaimer: string;
  bottomLinks: NavLink[];
};

export type SmtpSettings = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  notifyEmail: string; // one or more addresses (comma or new line separated)
  notifyOn: { leads: boolean; applications: boolean; messages: boolean; accounts: boolean; subscribers: boolean };
};

export const defaultSite: SiteSettings = {
  name: 'Brightlink',
  tagline: 'Independent UAE visa assistance, Dubai',
  logo: '',
  logoLight: '',
  favicon: '',
  phone: '+971566556645',
  phoneDisplay: '+971 56 655 6645',
  whatsapp: '971566556645',
  whatsappMessage: 'Hi Dubaivisaportal.ae, I need help with my visa',
  emailGeneral: '',
  emailVisa: '',
  address: 'Office M08-27, M1 Floor, Crystal Tower, Millennium Central Same Building, Al Asayel Street, Business Bay, Dubai, U.A.E',
  poBox: 'P.O Box: 554552',
  mapUrl: 'https://maps.app.goo.gl/Wub4NZefiQ7LBMkd9',
  mapEmbed: 'https://www.google.com/maps?q=Crystal+Tower+Business+Bay+Dubai&output=embed',
  hours: 'Monday – Friday: 9:00 am – 6:00 pm · Saturday: 10:00 am – 5:00 pm',
  hoursClosed: 'Sunday: Closed',
  social: {
    facebook: 'https://facebook.com/',
    instagram: '',
    youtube: 'https://youtube.com/',
    twitter: 'https://x.com/',
    linkedin: '',
    tiktok: '',
  },
  colors: { gold: '#E31E25', goldLight: '#FF5A5F', ink: '#1B1D1D', sand: '#F4F4F4' },
  showWhatsappButton: true,
  showMobileBar: true,
  showPreloader: true,
  headScripts: '',
  bodyScripts: '',
  seo: {
    titleTemplate: '%s | Brightlink',
    defaultTitle: 'UAE Tourist & Transit Visas | Brightlink - brightlink.ae',
    description:
      'Independent, Dubai-based help with UAE tourist and transit visas: 30 and 60-day tourist visas and 48 and 96-hour transit visas, clear prices and one helper per application.',
    keywords: 'Dubai visa, UAE visa, Dubai tourist visa, 30 day Dubai visa, 60 day Dubai visa, UAE transit visa, Dubai visa online',
    ogImage: '',
    googleVerification: '',
    bingVerification: '',
  },
};

export const defaultHeader: HeaderSettings = {
  topbar: {
    enabled: true,
    text: 'Independent UAE visa assistance - Dubai, United Arab Emirates',
    linkLabel: 'Apply now',
    linkHref: '/apply',
  },
  menu: [
    { label: 'Home', href: '/' },
    { label: 'eServices', href: '/eservices' },
    {
      label: 'Visa Types',
      href: '/visa-types',
      children: [
        { label: '30-day tourist · single entry', href: '/visa/30-day-single-entry-tourist-visa' },
        { label: '30-day tourist · multiple entry', href: '/visa/30-day-multiple-entry-tourist-visa' },
        { label: '60-day tourist · single entry', href: '/visa/60-day-single-entry-tourist-visa' },
        { label: '60-day tourist · multiple entry', href: '/visa/60-day-multiple-entry-tourist-visa' },
        { label: '48-hour transit visa', href: '/visa/48-hour-transit-visa' },
        { label: '96-hour transit visa', href: '/visa/96-hour-transit-visa' },
      ],
    },
    { label: 'About', href: '/about' },
    { label: 'Blog', href: '/blog' },
    { label: 'Contact', href: '/contact' },
    { label: 'FAQs', href: '/faqs' },
    { label: 'Track Application', href: '/track' },
  ],
  cta: { label: 'Apply', href: '/apply' },
  showLogin: true,
  mega: {
    enabled: false,
    attachTo: '/visa-types',
    eyebrow: 'UAE visas',
    title: 'Tourist and transit visas for the UAE.',
    text: 'Independent, Dubai-based help: one helper per application, every price shown upfront.',
    bullets: 'Independent service\nClear pricing, no hidden fees\nAvailable in 10 languages',
    groups: [
      {
        title: 'Tourist visas',
        links: [
          { label: '30-day tourist · single entry', href: '/visa/30-day-single-entry-tourist-visa', icon: 'plane' },
          { label: '30-day tourist · multiple entry', href: '/visa/30-day-multiple-entry-tourist-visa', icon: 'plane' },
          { label: '60-day tourist · single entry', href: '/visa/60-day-single-entry-tourist-visa', icon: 'plane' },
          { label: '60-day tourist · multiple entry', href: '/visa/60-day-multiple-entry-tourist-visa', icon: 'plane' },
        ],
      },
      {
        title: 'Transit visas',
        links: [
          { label: '48-hour transit visa', href: '/visa/48-hour-transit-visa', icon: 'plane' },
          { label: '96-hour transit visa', href: '/visa/96-hour-transit-visa', icon: 'plane' },
          { label: 'All visa types', href: '/visa-types', icon: 'layers' },
        ],
      },
    ],
    calculatorLabel: 'Visa types',
    calculatorHref: '/visa-types',
    allLabel: 'View all visa types',
    allHref: '/visa-types',
  },
};

export const defaultFooter: FooterSettings = {
  about:
    'Brightlink is an independent, Dubai-based assistance service for UAE tourist and transit visas. One helper, honest answers, every price shown upfront.',
  columns: [
    {
      title: 'Visas',
      links: [
        { label: 'All visa types', href: '/visa-types' },
        { label: '30-day tourist visa', href: '/visa/30-day-single-entry-tourist-visa' },
        { label: '60-day tourist visa', href: '/visa/60-day-single-entry-tourist-visa' },
        { label: 'Transit visas', href: '/visa/48-hour-transit-visa' },
        { label: 'Apply online', href: '/apply' },
      ],
    },
    {
      title: 'Navigation',
      links: [
        { label: 'About', href: '/about' },
        { label: 'Blog', href: '/blog' },
        { label: 'Contact', href: '/contact' },
        { label: 'Track Application', href: '/track' },
      ],
    },
  ],
  ctaTitle: 'Get your',
  ctaHighlight: 'UAE visa',
  ctaButton: { label: 'Apply now', href: '/apply' },
  newsletter: { enabled: false, title: 'Travel updates', text: 'UAE visa rule changes and travel tips.' },
  copyright: '© {year} Brightlink. All Rights Reserved.',
  disclaimer:
    'Brightlink is an independent visa assistance service based in Dubai, United Arab Emirates. We are not a government website and we are not affiliated with UAE immigration authorities. Final visa decisions always rest with the authorities.',
  bottomLinks: [
    { label: 'Terms & Conditions', href: '/terms' },
    { label: 'Refund Policy', href: '/refund' },
  ],
};

export const defaultSmtp: SmtpSettings = {
  host: '',
  port: 587,
  secure: false,
  user: '',
  pass: '',
  from: '',
  notifyEmail: '',
  notifyOn: { leads: true, applications: true, messages: true, accounts: true, subscribers: true },
};

export const SERVICE_OPTIONS = [
  '30-Day Tourist Visa (Single entry)',
  '30-Day Tourist Visa (Multiple entry)',
  '60-Day Tourist Visa (Single entry)',
  '60-Day Tourist Visa (Multiple entry)',
  '48-Hour Transit Visa',
  '96-Hour Transit Visa',
  'Other',
];

export const APPLICATION_STATUSES: { value: string; label: string; progress: number; color: string }[] = [
  { value: 'submitted', label: 'Submitted', progress: 10, color: 'slate' },
  { value: 'under_review', label: 'Under Review', progress: 25, color: 'blue' },
  { value: 'documents_required', label: 'Documents Required', progress: 30, color: 'amber' },
  { value: 'processing', label: 'Processing', progress: 50, color: 'indigo' },
  { value: 'initial_approval', label: 'Initial Approval', progress: 65, color: 'violet' },
  { value: 'medical_biometrics', label: 'Medical & Biometrics', progress: 80, color: 'cyan' },
  { value: 'approved', label: 'Visa Approved', progress: 95, color: 'emerald' },
  { value: 'completed', label: 'Completed', progress: 100, color: 'green' },
  { value: 'rejected', label: 'Rejected', progress: 100, color: 'red' },
  { value: 'cancelled', label: 'Cancelled', progress: 0, color: 'zinc' },
];

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'converted', 'closed'];

export type TranslationSettings = {
  provider: 'gemini' | 'google' | 'claude' | 'deepl' | 'kingmaker' | 'off';
  /** King Maker (own AI server): key (empty = the Auto Publisher's King Maker key), model, address */
  kingKey?: string;
  kingModel?: string;
  kingBase?: string;
  apiKey: string; // Claude or DeepL key
  model: string; // Claude model
  geminiKey: string; // Google Gemini key (aistudio.google.com/apikey)
  geminiModel: string;
  autoTranslate: boolean;
  enabled: string[]; // language codes shown on the website
  showSwitcher: boolean;
};

export const defaultTranslation: TranslationSettings = {
  // free Google Translate works at once; with a Gemini key in the environment Gemini is used
  provider: process.env.GEMINI_API_KEY ? 'gemini' : 'google',
  apiKey: '',
  model: 'claude-sonnet-5-5',
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  autoTranslate: true,
  enabled: ['en', 'ar', 'ru', 'tr', 'zh', 'fr', 'de', 'es', 'hi', 'ur'],
  showSwitcher: true,
};
