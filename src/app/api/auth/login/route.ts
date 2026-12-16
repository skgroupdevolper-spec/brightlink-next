import { prisma } from '@/lib/db';
import { ok, fail, rateLimit, clientIp } from '@/lib/api';
import { checkPassword, startSession, isStaff } from '@/lib/auth';
import { vaultOn, gateOk, cookieOf, report } from '@/lib/vault';

export async function POST(req: Request) {
  if (!rateLimit('login:' + clientIp(req), 10, 5 * 60_000)) return fail('Too many attempts. Please wait a few minutes.', 429);
  const { email, password, admin } = await req.json().catch(() => ({}));
  if (!email || !password) return fail('Email and password are required');
  const user = await prisma.user.findUnique({ where: { email: String(email).toLowerCase().trim() } });
  if (!user || !(await checkPassword(String(password), user.passwordHash))) {
    if (admin || (user && isStaff(user.role))) void report({ type: 'admin_login_fail', title: 'Wrong admin password', ip: clientIp(req), email: String(email).slice(0, 120) });
    return fail('Invalid email or password', 401);
  }
  if (!user.active) return fail('This account is disabled. Please contact support.', 403);
  if (admin && !isStaff(user.role)) return fail('This account does not have admin access', 403);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  // the hidden admin: staff can only sign in from a browser the security console let in
  if (vaultOn() && isStaff(user.role) && !(await gateOk(cookieOf(req)))) {
    void report({ type: 'attack', title: 'Correct admin password used outside the console', detail: 'Blocked. If this was not you, change this staff password now.', ip: clientIp(req), email: user.email });
    return fail('Invalid email or password', 401);
  }
  await startSession(user);
  if (isStaff(user.role)) void report({ type: 'admin_login_ok', title: 'Admin signed in', detail: `${user.email} (${user.role})`, ip: clientIp(req), email: user.email });
  return ok({ ok: true, role: user.role, redirect: isStaff(user.role) ? '/admin' : '/account' });
}
