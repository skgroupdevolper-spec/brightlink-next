// Brightlink: the website's own facts in one place (name, address, languages, where the articles live)
export const SITE_NAME = 'Brightlink';
export const SITE_DOMAIN = 'brightlink.ae';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://' + SITE_DOMAIN).replace(/\/+$/, '');
/** English has its own folder too (/en/…), exactly like brightlink.ae; "/" opens /en */
export const DEFAULT_LANG = 'en';
/** languages with their own finished pages (site/public/<lang>/…), copied from the website */
export const OWN_LANGS = ['en', 'ar', 'ru', 'de', 'es', 'fr', 'tr', 'zh'];
/** languages made by translation from the English pages (Admin → Translations) */
export const MORE_LANGS = ['hi', 'ur', 'fa', 'it', 'pt', 'nl', 'pl', 'id', 'ja', 'ko', 'bn', 'uk', 'kk'];
/** every language of the website besides English (the admin and the language list use this) */
export const SITE_LANGS = [...OWN_LANGS.filter((l) => l !== 'en'), ...MORE_LANGS];
export const RTL_LANGS = ['ar', 'ur', 'fa'];
/** the articles: /<lang>/articles (index), /<lang>/articles/<slug> */
export const POSTS_BASE = '/articles';
// the articles' files (English folder; one folder per article with its index.html)
export const POSTS_DIR = 'en/articles';
export const POSTS_INDEX = 'en/articles/index.html';
export const WHATSAPP_NUMBER = '971566556645';
/** Brightlink sells services, not fixed-price visas: the website apply page has no price list */
export const VISAS: Record<string, { name: string; short: string; visaFee: number; serviceFee: number }> = {};
/** the contact email the website shows, or MAIL_CONTACT on the server */
export const SITE_EMAIL: string = process.env.MAIL_CONTACT || 'info@brightlink.ae';
/** one sentence about the company (AI writer, assistant, translator) */
export const SITE_ABOUT =
  'Brightlink Management Consultancy (brightlink.ae), a Dubai company for business setup in the UAE (mainland, free zone and offshore companies, trade licences), UAE Golden Visas and other residence visas, PRO and corporate services';
/** the facts the website itself states (About, Contact, Terms) */
export const SITE_FACTS = [
  'Brightlink Management Consultancy LLC is based in Dubai: Crystal Tower, Business Bay, Office M08-27, M1 floor, Al Asayel St, Business Bay, Dubai, UAE.',
  'Office hours: Monday to Saturday 9:00 AM to 6:00 PM (Dubai time), Sunday closed.',
  'Services: business setup (mainland, free zone, offshore), trade, e-commerce, industrial, professional, commercial, general trading, tourism and holding company licences, licence renewals, UAE Golden Visa and other residence visas, PRO services and government approvals.',
  'Documents can be shared on WhatsApp; a rider collects an original document when one is needed.',
  'Contact: WhatsApp / phone +971 56 655 6645, email info@brightlink.ae, Golden Visa enquiries visa@brightlink.ae.',
];
/** the website's main pages, for links in articles and in the assistant's answers */
export const SITE_LINKS: { href: string; title: string }[] = [
  { href: '/en/business-setup', title: 'Business setup in the UAE' },
  { href: '/en/business-setup/freezone', title: 'Free zone company formation' },
  { href: '/en/services', title: 'All services' },
  { href: '/en/uae-golden-visa', title: 'UAE Golden Visa' },
  { href: '/en/visas', title: 'UAE visas' },
  { href: '/en/visaCalculator', title: 'Visa cost calculator' },
  { href: '/en/case-study', title: 'Case studies' },
  { href: '/en/articles', title: 'Articles' },
  { href: '/en/about-us', title: 'About Brightlink' },
  { href: '/en/contact-us', title: 'Contact us' },
];
