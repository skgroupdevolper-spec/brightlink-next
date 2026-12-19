import { cookies, headers } from 'next/headers';
import bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { prisma } from './db';
import { isConsoleStaff } from './staff-scope';
import { SESSION_COOKIE, signSession, verifySession, sessionCookieOptions, SessionPayload, cookieDomainFor } from './jwt';

/** a short fingerprint of the password: when the password changes, staff logins made before it stop working */
const pwVer = (h: string) => createHash('sha256').update('pv:' + h).digest('base64url').slice(0, 16);
const staffRole = (r?: string | null) => r === 'ADMIN' || r === 'EDITOR';

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function checkPassword(pw: string, hash: string) {
  // client accounts brought over from the old website keep their password: "scrypt$<salt hex>$<key hex>"
  if (String(hash).startsWith('scrypt$')) {
    const { scryptSync, timingSafeEqual } = await import('crypto');
    try {
      const [, salt, key] = String(hash).split('$');
      const want = Buffer.from(key, 'hex');
      const got = scryptSync(String(pw), Buffer.from(salt, 'hex'), want.length || 64, { N: 16384, r: 8, p: 1 });
      return want.length === 64 && timingSafeEqual(got, want);
    } catch {
      return false;
    }
  }
  return bcrypt.compare(pw, hash);
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/**
 * Login cookie + live database check: the account must still exist and be active,
 * and the role comes from the database (a disabled or downgraded admin loses access at once).
 */
export async function getVerifiedSession(): Promise<SessionPayload | null> {
  const s = await getSession();
  if (!s) return null;
  const user = await prisma.user.findUnique({ where: { id: s.sub }, select: { id: true, role: true, name: true, email: true, active: true, passwordHash: true } });
  if (!user || !user.active) return null;
  if (staffRole(user.role) && s.pv !== pwVer(user.passwordHash)) return null;
  return { sub: user.id, role: user.role as SessionPayload['role'], name: user.name, email: user.email };
}

export async function getCurrentUser() {
  const s = await getSession();
  if (!s) return null;
  const user = await prisma.user.findUnique({ where: { id: s.sub } });
  if (!user || !user.active) return null;
  if (staffRole(user.role) && s.pv !== pwVer(user.passwordHash)) return null;
  return user;
}

export async function startSession(user: { id: string; role: string; name: string; email: string }) {
  const ph = (await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } }))?.passwordHash || '';
  const token = await signSession({
    sub: user.id,
    role: user.role as SessionPayload['role'],
    name: user.name,
    email: user.email,
    pv: pwVer(ph),
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, { ...sessionCookieOptions, domain: await sharedDomain() });
}

/** the login cookie is shared with the client dashboard address (app.<domain>) */
async function sharedDomain() {
  try {
    const h = await headers();
    return cookieDomainFor(h.get('x-forwarded-host') || h.get('host'));
  } catch {
    return undefined;
  }
}

export async function endSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', { ...sessionCookieOptions, domain: await sharedDomain(), maxAge: 0 });
}

export function isStaff(role?: string | null) {
  return role === 'ADMIN' || role === 'EDITOR';
}

/** Returns the staff session or null */
export async function requireStaff() {
  const s = await getVerifiedSession();
  if (!s || !isStaff(s.role)) return null;
  return s;
}

export async function requireAdmin() {
  const s = await getVerifiedSession();
  if (!s || s.role !== 'ADMIN') return null;
  return s;
}

/** the owner, or console staff when the screen is one they may use (blog, prices) */
export async function requireAdminOrStaff(staffMayUse: boolean) {
  const s = await getVerifiedSession();
  if (!s) return null;
  if (s.role === 'ADMIN') return s;
  return staffMayUse && s.role === 'EDITOR' && isConsoleStaff(s.email) ? s : null;
}
