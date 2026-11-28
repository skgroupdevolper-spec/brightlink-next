// The client portal pages of the website (/portal, /portal-login, /portal-reset), as the old server served them:
// the page files are unchanged; signed-out visitors are sent to the login page and signed-in ones to the portal,
// and a valid login link from the "forgot password" email signs the client in.
import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { SITE_ROOT } from '@/lib/vs/render';
import { client, resetUser } from '@/lib/dvp/api';
import { startSession } from '@/lib/auth';
import { siteHeader } from '@/lib/vs/header-core';

export const dynamic = 'force-dynamic';
const PAGES = new Set(['portal', 'portal-login', 'portal-reset']);
const HEADERS = { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' };

function page(name: string) {
  // the header gets the account icon like every other page
  const html = siteHeader(fs.readFileSync(path.join(SITE_ROOT, name + '.html'), 'utf8'), 'en');
  return new Response(html, { status: 200, headers: HEADERS });
}
// a relative address: behind the proxy the request URL can carry the server's inner host, never the website's
const go = (_req: Request, to: string) => new NextResponse(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });

export async function GET(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  if (!PAGES.has(name)) return new Response('Not found', { status: 404 });
  if (name === 'portal') return (await client()) ? page(name) : go(req, '/portal-login');
  if (name === 'portal-login') return (await client()) ? go(req, '/portal') : page(name);
  const u = await resetUser(new URL(req.url).searchParams.get('token') || '');
  if (!u) return go(req, '/portal-login?reset=invalid');
  await startSession(u);
  return page(name);
}
