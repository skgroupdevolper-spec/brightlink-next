// ADMIN_EMAIL + ADMIN_PASSWORD (server environment): that admin account exists, is active and has that password.
import { prisma } from './db';
import { checkPassword, hashPassword } from './auth';

export async function syncEnvAdmin(): Promise<string> {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'skipped (ADMIN_EMAIL is not an email address)';
  if (password.length < 8) return 'skipped (ADMIN_PASSWORD needs at least 8 characters)';
  const u = await prisma.user.findUnique({ where: { email } });
  if (!u) {
    await prisma.user.create({ data: { name: 'Admin', email, passwordHash: await hashPassword(password), role: 'ADMIN', active: true } });
    return 'created';
  }
  const same = await checkPassword(password, u.passwordHash);
  if (same && u.role === 'ADMIN' && u.active) return 'unchanged';
  await prisma.user.update({
    where: { id: u.id },
    data: { role: 'ADMIN', active: true, ...(same ? {} : { passwordHash: await hashPassword(password), resetToken: null, resetExpires: null }) },
  });
  return same ? 'made admin' : 'password updated';
}
