import path from 'path';
import os from 'os';
import fs from 'fs';
// The website's own address: NEXT_PUBLIC_SITE_URL, or the hosting's APP_URL (xCloud sets it), so links in emails,
// WhatsApp messages and payment pages point to the address the site actually runs on
if (!process.env.NEXT_PUBLIC_SITE_URL && process.env.APP_URL) process.env.NEXT_PUBLIC_SITE_URL = process.env.APP_URL.replace(/\/+$/, '');
// brightlink.ae is live: an old test address (xCloud *.1wp.site) left in the settings must not end up in links
if (/\.1wp\.site/i.test(process.env.NEXT_PUBLIC_SITE_URL || '')) process.env.NEXT_PUBLIC_SITE_URL = 'https://brightlink.ae';

import createNextIntlPlugin from 'next-intl/plugin';

// next-intl (https://next-intl.dev) handles languages, UI texts and formatting
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
// On Vercel the public address is known automatically
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
if (!process.env.NEXT_PUBLIC_SITE_URL && vercelUrl) process.env.NEXT_PUBLIC_SITE_URL = `https://${vercelUrl}`;


// Link to the private security console: .vault-gate.json in the website user's home folder (never in git, kept across deploys).
function vaultGate() {
  for (const f of ['.vault-gate.json', path.join(os.homedir(), '.vault-gate.json')]) {
    try {
      const v = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (v.site && v.secret && v.url) return { VAULT_SITE_ID: String(v.site), VAULT_SECRET: String(v.secret), VAULT_URL: String(v.url) };
    } catch {
      /* not linked */
    }
  }
  return {};
}
const VAULT = vaultGate();
const nextConfig = {
  env: { ...(process.env.NEXT_PUBLIC_SITE_URL ? { NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL } : {}), ...VAULT },
  reactStrictMode: true,
  poweredByHeader: false,
  // the language home pages live at /ar/, /de/ … (with the slash, as on the old server); other
  // addresses lose a trailing slash in the middleware
  skipTrailingSlashRedirect: true,
  compress: true,
  // Allow images from any https host (admins can paste external image URLs)
  images: {
    unoptimized: true,
  },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  // a test copy (staging.<domain> or xCloud's *.1wp.site test address) stays out of Google (the real site is unaffected)
  async headers() {
    // the site's script and styles carry their version in the address (?v=…): browsers keep them for a year
    const year = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];
    const versioned = ['/bl-site.js', '/bl-site.css', '/bl-feedback.js', '/bl-calc.js', '/vs-chat.js', '/bl-chat.css', '/vs-edit.js'].map((source) => ({ source, has: [{ type: 'query', key: 'v' }], headers: year }));
    const week = [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }];
    return [
      ...versioned,
      { source: '/brand/:path*', headers: week },
      { source: '/:path*', has: [{ type: 'host', value: '(staging\\..*|.*\\.1wp\\.site)' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
  // brightlink.ae's own short links, as on the website (308 to the page)
  async redirects() {
    const L = ':lang(en|ar|ru|de|es|fr|tr|zh|hi|ur|fa|it|pt|nl|pl|id|ja|ko|bn|uk|kk)';
    return [
      { source: `/${L}/golden-visa`, destination: '/:lang/uae-golden-visa', permanent: true },
      { source: `/${L}/dubai-golden-visa`, destination: '/:lang/uae-golden-visa', permanent: true },
      { source: `/${L}/contacts`, destination: '/:lang/contact-us', permanent: true },
    ];
  },
  // Let's Encrypt SSL check files (free https certificate on xCloud / VPS)
  async rewrites() {
    return { beforeFiles: [{ source: '/.well-known/acme-challenge/:token', destination: '/api/acme-challenge/:token' }] };
  },
  serverExternalPackages: ['@prisma/client', 'bcryptjs', 'nodemailer', 'sharp'],
  experimental: {
    serverActions: { bodySizeLimit: '20mb' },
  },
};

export default withNextIntl(nextConfig);
