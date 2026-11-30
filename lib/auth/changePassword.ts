import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { hashToken } from '@/lib/auth/tokens';
import { assertNotRateLimited, recordLoginAttempt } from '@/lib/auth/rateLimit';

const MIN_LENGTH = 8;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

// A signed-in person changes their own password. The current password is
// checked first (wrong guesses count toward the same 15-minute lock as
// sign-in), then every other login for this user ends; the session that made
// the change stays signed in.
export async function changeOwnPassword(userId: string, sessionCookieName: string, formData: FormData): Promise<void> {
  const current = text(formData, 'currentPassword');
  const next = text(formData, 'newPassword');
  const confirm = text(formData, 'confirmPassword');

  if (!current) throw new Error('Enter your current password.');
  if (next.length < MIN_LENGTH) throw new Error(`New password must be at least ${MIN_LENGTH} characters.`);
  if (next !== confirm) throw new Error("New passwords don't match.");
  if (next === current) throw new Error('Choose a password different from your current one.');

  const limiterKey = `password-change:${userId}`;
  await assertNotRateLimited(limiterKey);

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await verifyPassword(current, user.passwordHash))) {
    await recordLoginAttempt(limiterKey, false);
    throw new Error('Your current password is not right.');
  }
  await recordLoginAttempt(limiterKey, true);

  const store = await cookies();
  const token = store.get(sessionCookieName)?.value;
  const keep = token ? hashToken(token) : null;

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } }),
    prisma.session.deleteMany({ where: { userId, ...(keep ? { tokenHash: { not: keep } } : {}) } }),
    // A reset link sent before the change should not undo it.
    prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
}
