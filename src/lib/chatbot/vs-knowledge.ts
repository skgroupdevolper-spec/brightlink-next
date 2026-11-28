// What the website assistant knows about brightlink.ae: contact, the facts the site states, prices, the FAQ,
// every visa page, every blog article (built-in and added in the admin).
import { getPrices } from '@/lib/dvp/prices';
import { POSTS_DIR, SITE_FACTS, SITE_EMAIL, WHATSAPP_NUMBER } from '@/lib/vs/site';
import fs from 'fs';
import path from 'path';
import { getVs } from '@/lib/vs/store';
import { SITE_ROOT, decEnt, guideZone, listBuiltGuides } from '@/lib/vs/render';
import { VISA_LABELS } from '@/lib/vs/apps';
import { prisma } from '@/lib/db';
import { englishPaths, readEnglish } from '@/lib/vs/files';

const read = (rel: string) => {
  try {
    return fs.readFileSync(path.join(SITE_ROOT, rel), 'utf8');
  } catch {
    return '';
  }
};
const plain = (h: string) =>
  decEnt(
    h
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
      .replace(/<\/(p|li|h2|h3|summary|div)>/g, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim();
const between = (h: string, a: string, b: string) => {
  const i = h.indexOf(a);
  if (i < 0) return '';
  const j = h.indexOf(b, i + a.length);
  return j < 0 ? h.slice(i) : h.slice(i, j);
};

export type Article = { title: string; excerpt: string; url: string; body: string };

export async function vsKnowledge() {
  const site = await getVs('vs.site');
  // FAQ page (question button + answer block)
  const faqHtml = read('faqs.html');
  const faq = [...faqHtml.matchAll(/<button class="faq-q"[^>]*>([\s\S]*?)<span class="faq-plus"[\s\S]*?<div class="faq-a"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => `Q: ${plain(m[1])}\nA: ${plain(m[2])}`).join('\n');
  // the website's prices (visa fee + our service fee, AED)
  const prices = Object.entries(await getPrices())
    .map(([k, v]) => `${VISA_LABELS[k] || v.name}: AED ${v.visaFee + v.serviceFee} total (visa fee AED ${v.visaFee} + service fee AED ${v.serviceFee})`)
    .join('\n');
  const text = [
    `CONTACT: WhatsApp +${String(site.whatsapp || WHATSAPP_NUMBER).replace(/\D/g, '')} (fastest), email ${site.email || SITE_EMAIL}. A helper answers on WhatsApp.`,
    `ABOUT US:\n${SITE_FACTS.join('\n')}`,
    `PRICES (every price includes all fees; the total is confirmed with the client before anything is charged):\n${prices}`,
    `USEFUL PAGES: apply online /apply · track an application /track (reference BL-XXXXXX + last name) · all visa types /visa-types · how to apply /how-to-apply · eServices /eservices · FAQ /faqs · blog /blog · contact /contact · refund policy /refund · terms /terms`,
    faq && `FAQ:\n${faq}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const articles: Article[] = [];
  // the visa pages
  try {
    // every English page of brightlink.ae
    for (const p of englishPaths()) {
      const h = readEnglish(p);
      if (!h) continue;
      const title = plain((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || p);
      const excerpt = decEnt((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
      const main = between(h, '<h1', '<footer');
      articles.push({ title, excerpt, url: '/en' + (p === '/' ? '' : p), body: plain(main).slice(0, 2200) });
    }
  } catch {
    /* no visa folder */
  }
  for (const p of ['/visa-types', '/how-to-apply', '/eservices', '/dubai-visa', '/refund', '/about']) {
    const h = read(p.slice(1) + '.html');
    if (!h) continue;
    articles.push({
      title: plain((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || p),
      excerpt: decEnt((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || ''),
      url: p,
      body: plain(between(h, '<h1', '<footer')).slice(0, 2000),
    });
  }
  // guides (with the admin's changes) and posts added in the admin
  const govs = await getVs('vs.guides');
  for (const g of listBuiltGuides()) {
    const ov = govs[g.slug];
    if (ov?.published === false) continue;
    const h = read(POSTS_DIR + '/' + g.slug + '/index.html') || read(POSTS_DIR + '/' + g.slug + '.html');
    const z = guideZone(h);
    const body = ov?.body ? ov.body : z ? plain(h.slice(z.a, z.b)) : '';
    articles.push({ title: ov?.title || g.title, excerpt: ov?.excerpt || g.excerpt, url: '/blog/' + g.slug, body: body.slice(0, 1600) });
  }
  for (const p of (await getVs('vs.posts')).filter((x) => x.published)) {
    articles.push({ title: p.title, excerpt: p.excerpt, url: '/blog/' + p.slug, body: (p.html ? plain(p.html) : p.body).slice(0, 1600) });
  }
  // articles of the Auto Publisher that are not (yet) in the posts list
  const own = new Set(articles.map((a) => a.url));
  const auto = await prisma.post.findMany({ where: { status: 'published' }, select: { slug: true, title: true, excerpt: true, content: true } }).catch(() => []);
  for (const p of auto) if (!own.has('/blog/' + p.slug)) articles.push({ title: p.title, excerpt: p.excerpt || '', url: '/blog/' + p.slug, body: plain(p.content).slice(0, 1600) });
  return { text, articles };
}
