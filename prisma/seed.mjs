// Seeds the database with the website content and the first admin user.
//   node prisma/seed.mjs          -> only fills an EMPTY database (safe to run on every build)
//   node prisma/seed.mjs --force  -> re-creates all pages/posts/services/FAQs (keeps users, leads & applications)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { readdirSync } from 'fs';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env manually (no extra dependency)
const envFile = path.join(__dirname, '..', '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

if (!process.env.DATABASE_URL) process.env.DATABASE_URL = process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL || '';
const prisma = new PrismaClient();
const force = process.argv.includes('--force');
// brightlink.ae's services (as in its Services menu), offered in the client dashboard's application form
const BL_SERVICES = [
  {
  "title": "Business Setup in the UAE",
  "slug": "business-setup-in-the-uae",
  "link": "/en/services/business-setup-in-the-uae",
  "category": "Company formation"
  },
  {
  "title": "Establishing a Business on the Mainland",
  "slug": "establishing-a-business-on-the-mainland",
  "link": "/en/services/establishing-a-business-on-the-mainland",
  "category": "Company formation"
  },
  {
  "title": "Creating a Business in Free Zone",
  "slug": "freezone-company-formation",
  "link": "/en/services/freezone-company-formation",
  "category": "Company formation"
  },
  {
  "title": "Establishment of Offshore Company",
  "slug": "offshore-company-formation",
  "link": "/en/services/offshore-company-formation",
  "category": "Company formation"
  },
  {
  "title": "UAE Trade License: Issuance & Renewal",
  "slug": "trade-license",
  "link": "/en/services/trade-license",
  "category": "Company formation"
  },
  {
  "title": "UAE E-Commerce License",
  "slug": "ecommerce-license",
  "link": "/en/services/ecommerce-license",
  "category": "Company formation"
  },
  {
  "title": "UAE Industrial License",
  "slug": "industrial-license",
  "link": "/en/services/industrial-license",
  "category": "Company formation"
  },
  {
  "title": "Professional License Dubai",
  "slug": "professional-license",
  "link": "/en/services/professional-license",
  "category": "Company formation"
  },
  {
  "title": "Commercial License Dubai",
  "slug": "commercial-license",
  "link": "/en/services/commercial-license",
  "category": "Company formation"
  },
  {
  "title": "General Trading License",
  "slug": "general-trading-license",
  "link": "/en/services/general-trading-license",
  "category": "Company formation"
  },
  {
  "title": "Tourism License Dubai",
  "slug": "tourism-license",
  "link": "/en/services/tourism-license",
  "category": "Company formation"
  },
  {
  "title": "Holding Company License",
  "slug": "holding-company-license",
  "link": "/en/services/holding-company-license",
  "category": "Company formation"
  },
  {
  "title": "License Renewals in Dubai",
  "slug": "license-renewals",
  "link": "/en/services/license-renewals",
  "category": "Company formation"
  },
  {
  "title": "Nominee Services",
  "slug": "nominee-services",
  "link": "/en/services/nominee-services",
  "category": "Company formation"
  },
  {
  "title": "Flexi Desk & Virtual Office UAE",
  "slug": "flexi-desk-virtual-office",
  "link": "/en/services/flexi-desk-virtual-office",
  "category": "Company formation"
  },
  {
  "title": "Company Liquidation UAE",
  "slug": "company-liquidation",
  "link": "/en/services/company-liquidation",
  "category": "Company formation"
  },
  {
  "title": "Bank Account Assistance",
  "slug": "bank-account-assistance",
  "link": "/en/services/bank-account-assistance",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Corporate Bank Account Opening UAE",
  "slug": "corporate-bank-account-opening",
  "link": "/en/services/corporate-bank-account-opening",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Personal Bank Account Opening UAE",
  "slug": "personal-bank-account-opening",
  "link": "/en/services/personal-bank-account-opening",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Offshore Bank Account Opening UAE",
  "slug": "offshore-bank-account-opening",
  "link": "/en/services/offshore-bank-account-opening",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "VAT Registration",
  "slug": "vat-registration",
  "link": "/en/services/vat-registration",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "VAT De-registration",
  "slug": "vat-deregistration",
  "link": "/en/services/vat-deregistration",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "VAT Filing",
  "slug": "vat-filing",
  "link": "/en/services/vat-filing",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Corporate Tax Registration",
  "slug": "corporate-tax-registration",
  "link": "/en/services/corporate-tax-registration",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Corporate Tax Compliance",
  "slug": "corporate-tax-compliance",
  "link": "/en/services/corporate-tax-compliance",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Corporate Tax Return Filing",
  "slug": "corporate-tax-return-filing",
  "link": "/en/services/corporate-tax-return-filing",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Bookkeeping Services",
  "slug": "bookkeeping-services",
  "link": "/en/services/bookkeeping-services",
  "category": "Banking, tax & compliance"
  },
  {
  "title": "Residency Visas in the UAE",
  "slug": "residence-visa",
  "link": "/en/services/residence-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Golden Visa",
  "slug": "dubai-golden-visa",
  "link": "/en/uae-golden-visa/dubai-golden-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Investor Visa",
  "slug": "investor-visa",
  "link": "/en/services/investor-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Dependent Visas",
  "slug": "family-visa",
  "link": "/en/uae-golden-visa/family-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Employment Visa Services",
  "slug": "employment-visa-services",
  "link": "/en/services/employment-visa-services",
  "category": "Visas & PRO services"
  },
  {
  "title": "PRO Services",
  "slug": "pro-services",
  "link": "/en/services/pro-services",
  "category": "Visas & PRO services"
  },
  {
  "title": "Virtual Work Visa",
  "slug": "virtual-work-visa",
  "link": "/en/services/virtual-work-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Tourist Visa",
  "slug": "tourist-visa",
  "link": "/en/services/tourist-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Maid Visa",
  "slug": "maid-visa",
  "link": "/en/services/maid-visa",
  "category": "Visas & PRO services"
  },
  {
  "title": "Amer Center",
  "slug": "amer-center",
  "link": "/en/services/amer-center",
  "category": "Visas & PRO services"
  },
  {
  "title": "Emirates ID Services",
  "slug": "emirates-id-services",
  "link": "/en/services/emirates-id-services",
  "category": "Visas & PRO services"
  },
  {
  "title": "Power of Attorney",
  "slug": "power-of-attorney",
  "link": "/en/services/power-of-attorney",
  "category": "Visas & PRO services"
  },
  {
  "title": "Legal Translation",
  "slug": "legal-translation",
  "link": "/en/services/legal-translation",
  "category": "Visas & PRO services"
  },
  {
  "title": "Document Attestation",
  "slug": "document-attestation",
  "link": "/en/services/document-attestation",
  "category": "Visas & PRO services"
  },
  {
  "title": "Wills & Testament",
  "slug": "wills-testament",
  "link": "/en/services/wills-testament",
  "category": "Visas & PRO services"
  },
  {
  "title": "DLD Trustee Services",
  "slug": "dld-trustee-services",
  "link": "/en/services/dld-trustee-services",
  "category": "Property & support"
  },
  {
  "title": "RERA License Dubai",
  "slug": "rera-license",
  "link": "/en/services/rera-license",
  "category": "Property & support"
  },
  {
  "title": "Property Revaluation",
  "slug": "property-revaluation",
  "link": "/en/services/property-revaluation",
  "category": "Property & support"
  },
  {
  "title": "Medical & EID",
  "slug": "medical-and-emirates-id",
  "link": "/en/services/medical-and-emirates-id",
  "category": "Property & support"
  },
  {
  "title": "Visa Validity Checker",
  "slug": "visa-validity-checker",
  "link": "/en/services/visa-validity-checker",
  "category": "Property & support"
  },
  {
  "title": "ILOE Insurance",
  "slug": "iloe-insurance",
  "link": "/en/services/iloe-insurance",
  "category": "Property & support"
  },
  {
  "title": "Driver's License in the UAE",
  "slug": "drivers-license",
  "link": "/en/services/drivers-license",
  "category": "Property & support"
  },
  {
  "title": "Product Registration",
  "slug": "product-registration",
  "link": "/en/services/product-registration",
  "category": "Property & support"
  },
  {
  "title": "Trademark Registration",
  "slug": "trademark-registration",
  "link": "/en/services/trademark-registration",
  "category": "Property & support"
  }
  ];

async function main() {
  // 1) Admin user
  const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
  if (adminCount === 0 && !process.env.ADMIN_PASSWORD && (process.env.VERCEL || process.env.ADMIN_SETUP === 'web')) {
    // No default password on public hosting: the first visitor of /admin/login creates the admin account.
    console.log('ℹ No admin yet - open /admin/login on your website to create the admin account.');
  } else if (adminCount === 0) {
    const email = (process.env.ADMIN_EMAIL || 'admin@brightlink.ae').toLowerCase();
    // no password given: a random one, written only to ADMIN-LOGIN.txt on the server (not in git, not in the log)
    const password = process.env.ADMIN_PASSWORD || (await import('crypto')).randomBytes(9).toString('base64url');
    if (!process.env.ADMIN_PASSWORD) (await import('fs')).writeFileSync(new URL('../ADMIN-LOGIN.txt', import.meta.url), `Admin login (change the password after the first login)\n${email}\n${password}\n`, { mode: 0o600 });
    await prisma.user.upsert({
      where: { email },
      update: { role: 'ADMIN', active: true, passwordHash: await bcrypt.hash(password, 10) },
      create: { name: 'Administrator', email, role: 'ADMIN', passwordHash: await bcrypt.hash(password, 10) },
    });
    console.log(process.env.ADMIN_PASSWORD ? `✔ Admin user created: ${email}` : `✔ Admin user created: ${email} (password in ADMIN-LOGIN.txt)`);
  } else if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    // admin login set in the hosting's environment (ADMIN_EMAIL + ADMIN_PASSWORD): applied on every start
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const u = await prisma.user.findUnique({ where: { email } });
    const same = u && u.role === 'ADMIN' && u.active !== false && u.passwordHash && (await bcrypt.compare(process.env.ADMIN_PASSWORD, u.passwordHash));
    if (!same) {
      const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
      await prisma.user.upsert({ where: { email }, update: { role: 'ADMIN', active: true, passwordHash }, create: { name: 'Administrator', email, role: 'ADMIN', passwordHash } });
      console.log(`✔ Admin login set from the environment: ${email}`);
    }
    // the generated first password is no longer needed
    const fs = await import('fs');
    const f = new URL('../ADMIN-LOGIN.txt', import.meta.url);
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }

  // 2) brightlink.ae's services in the client dashboard (Admin → Services). The website pages themselves are the
  //    finished HTML in site/public and need no database content. A database that still has only the old
  //    starter visas (tourist / transit) gets Brightlink's list instead.
  const OLD = ['tourist30-single', 'tourist30-multiple', 'tourist60-single', 'tourist60-multiple', 'transit48', 'transit96'];
  const rows = await prisma.service.findMany({ select: { slug: true } });
  const onlyOld = rows.length > 0 && rows.every((r) => OLD.includes(r.slug || ''));
  if (rows.length === 0 || onlyOld || force) {
    if (force || onlyOld) await prisma.service.deleteMany({});
    for (const [i, s] of BL_SERVICES.entries()) await prisma.service.create({ data: { ...s, icon: 'star', order: i + 1, active: true } });
    console.log(`✔ ${BL_SERVICES.length} Brightlink services`);
  }
}

/* One page per service (/services/<slug>) + service cards linked to them. Runs once per website. */
async function servicePages() {
  const key = 'upgrade:service-pages-v1';
  if (await prisma.setting.findUnique({ where: { key } })) return;
  let made = 0;
  for (const s of SP.SERVICE_PAGES) {
    const slug = `services/${s.slug}`;
    if (!(await prisma.page.findUnique({ where: { slug } }))) {
      await prisma.page.create({ data: { slug, title: s.title, metaDescription: s.description, blocks: JSON.stringify(SP.servicePageBlocks(s)), status: 'published' } });
      made++;
    }
    const match = await prisma.service.findFirst({ where: { title: { in: [s.title, s.replaces].filter(Boolean) } } });
    const data = { title: s.title, subtitle: s.subtitle, description: s.description, icon: s.icon, link: `/${slug}`, slug: s.slug };
    if (match) await prisma.service.update({ where: { id: match.id }, data: s.replaces && match.title === s.replaces ? { ...data, price: s.price } : { link: data.link, slug: s.slug } });
    else await prisma.service.create({ data: { ...data, price: s.price, category: 'main', order: 50, active: true } });
  }
  await prisma.setting.upsert({ where: { key }, update: { value: '1' }, create: { key, value: '1' } });
  console.log(`✔ Service pages: ${made} created, service cards linked`);
}

/* prisma/translations/<lang>.json = { "plain": { english: translation }, "html": { englishHtml: translationHtml } }
   Loaded into the translation memory once per file version. */
async function loadTranslationPacks() {
  const dir = path.join(__dirname, 'translations');
  if (!existsSync(dir)) return;
  const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const locale = file.replace('.json', '');
    const raw = readFileSync(path.join(dir, file), 'utf8');
    const version = sha1(raw);
    const flag = await prisma.setting.findUnique({ where: { key: 'pack:' + locale } });
    if (flag?.value === version) continue;
    let pack;
    try { pack = JSON.parse(raw); } catch (e) { console.error('Bad translation file', file, e.message); continue; }
    const rows = [];
    for (const part of ['plain', 'html']) {
      for (const [en, tr] of Object.entries(pack[part] || {})) if (en && typeof tr === 'string' && tr.trim()) rows.push({ key: `pack:${locale}:${sha1(en)}`, text: tr });
    }
    await prisma.translationMemory.deleteMany({ where: { key: { startsWith: `pack:${locale}:` } } });
    const seen = new Set();
    const unique = rows.filter((r) => (seen.has(r.key) ? false : seen.add(r.key)));
    for (let i = 0; i < unique.length; i += 400) await prisma.translationMemory.createMany({ data: unique.slice(i, i + 400) });
    // New built-in translations: website texts (not blog posts, not hand-edited ones) are rebuilt
    // instantly on their next visit, so the new professional translations show up everywhere
    await prisma.translation.deleteMany({ where: { locale, status: 'auto', entity: { not: 'post' } } }).catch(() => {});
    await prisma.setting.upsert({ where: { key: 'pack:' + locale }, update: { value: version }, create: { key: 'pack:' + locale, value: version } });
    console.log(`✔ Built-in ${locale.toUpperCase()} translations: ${unique.length} texts`);
  }
}

async function upgrades() {
  const done = async (key) => !!(await prisma.setting.findUnique({ where: { key: 'upgrade:' + key } }));
  const mark = (key) => prisma.setting.upsert({ where: { key: 'upgrade:' + key }, update: { value: '1' }, create: { key: 'upgrade:' + key, value: '1' } });
  // v2: add the cost calculator section to the home page (right after the hero)
  if (!(await done('estimate-v1'))) {
    const home = await prisma.page.findUnique({ where: { slug: 'home' } });
    if (home) {
      let blocks = [];
      try { blocks = JSON.parse(home.blocks || '[]'); } catch {}
      if (!blocks.some((x) => x.type === 'estimate')) {
        blocks.splice(Math.min(1, blocks.length), 0, C.estimateBlock());
        await prisma.page.update({ where: { id: home.id }, data: { blocks: JSON.stringify(blocks) } });
        console.log('✔ Added the cost calculator to the home page');
      }
    }
    await mark('estimate-v1');
  }
  // calculator: drop the old "per application" property / business checks (no longer charged)
  if (!(await done('estimate-no-application-fees'))) {
    const row = await prisma.setting.findUnique({ where: { key: 'estimate' } });
    if (row) {
      try {
        const v = JSON.parse(row.value);
        const old = /property valuation|title deed check|trade licen[cs]e & capital/i;
        for (const c of v.categories || []) if (Array.isArray(c.fees)) c.fees = c.fees.filter((f) => !(f.applies === 'application' && old.test(f.label || '')));
        await prisma.setting.update({ where: { key: 'estimate' }, data: { value: JSON.stringify(v) } });
      } catch {}
    }
    await mark('estimate-no-application-fees');
  }
  // calculator: no entry permit fee any more (removed everywhere)
  if (!(await done('estimate-no-entry-permit'))) {
    const row = await prisma.setting.findUnique({ where: { key: 'estimate' } });
    if (row) {
      try {
        const v = JSON.parse(row.value);
        const isEntry = (f) => /^\s*entry\s*permit/i.test(f?.label || '');
        if (Array.isArray(v.fees)) v.fees = v.fees.filter((f) => !isEntry(f));
        if (v.step2Text === 'Renewals inside the UAE skip the entry permit.') v.step2Text = 'Is this your first Golden Visa or a renewal?';
        if (v.locationText === 'This decides the entry permit or change of status fee.') v.locationText = 'This decides whether a change of status fee applies.';
        for (const o of [...(v.categories || []), ...(v.types || [])]) if (Array.isArray(o.fees)) o.fees = o.fees.filter((f) => !isEntry(f));
        await prisma.setting.update({ where: { key: 'estimate' }, data: { value: JSON.stringify(v) } });
      } catch {}
    }
    await mark('estimate-no-entry-permit');
  }
  // real Google reviews (Brightlink Management Consultancy) as active testimonials
  if (!(await done('google-reviews-v1'))) {
    let n = 0;
    for (const [i, [name, text]] of C.googleReviews.entries()) {
      if (await prisma.testimonial.findFirst({ where: { name } })) continue;
      await prisma.testimonial.create({ data: { name, text, role: 'Google review', country: '', rating: 5, order: 10 + i, active: true } });
      n++;
    }
    await mark('google-reviews-v1');
    console.log(`✔ ${n} Google reviews added to testimonials`);
  }
}

main()
  .then(() => console.log('Seed finished.'))
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
