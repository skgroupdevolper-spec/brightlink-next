// Edge-safe JWT helpers (used by middleware and server code)
import { SignJWT, jwtVerify } from 'jose';

export type SessionPayload = {
  sub: string;
  role: 'ADMIN' | 'EDITOR' | 'CUSTOMER';
  name: string;
  email: string;
  pv?: string; // password version: a changed password ends the login
};

// one login for the website and the client dashboard address (app.<domain>): the cookie belongs to the whole domain
export const SESSION_COOKIE = 'dvp_session';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  // Without JWT_SECRET, the (secret) database address is used as key material so sessions stay secure on Vercel.
  const db = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL || '';
  const s = process.env.JWT_SECRET || (/^(postgres|mysql)/.test(db) ? 'rgv-session:' + db : 'dev-secret-change-me-please-32-characters!!');
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function verifySession(token?: string | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

/** The domain the login cookie is shared on (COOKIE_DOMAIN, or the website's domain when the client
 * dashboard has its own address) — only when the request came in on that domain or one of its subdomains */
export function cookieDomainFor(host: string | null | undefined): string | undefined {
  let d = (process.env.COOKIE_DOMAIN || '').trim().toLowerCase().replace(/^\./, '');
  if (!d && process.env.PORTAL_ON_MAIN !== '1' && process.env.NEXT_PUBLIC_SITE_URL) {
    try {
      d = new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      d = '';
    }
  }
  if (!d || d === 'localhost' || /^[\d.]+$/.test(d)) return undefined;
  const h = String(host || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
  return h === d || h.endsWith('.' + d) ? d : undefined;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production' && (!!process.env.VERCEL || (process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https')),
  path: '/',
  maxAge: MAX_AGE,
};
