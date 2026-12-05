import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/authGuard';
import {
  changeAccountPassword,
  findAccountByIdOrContact,
  registerAccountInStore,
  checkAuthRateLimit,
} from '@/lib/auth/accountStore';
import {
  signSessionToken,
  attachSessionCookie,
  hashPassword,
  verifyPassword,
} from '@/lib/auth/session';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const rateCheck = checkAuthRateLimit(`change-pw:${auth.session.userId}`, 6, 15 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many password change attempts. Please wait ${rateCheck.retryAfterSec} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: 'Please fill in your current password and new password fields.' },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'New password and confirmation do not match.' },
        { status: 400 }
      );
    }

    const db = getDb();
    if (db) {
      const existingUsers = await db
        .select()
        .from(users)
        .where(eq(users.id, auth.session.userId))
        .limit(1);

      const dbUser = existingUsers[0];
      if (dbUser) {
        if (!dbUser.passwordHash || !verifyPassword(currentPassword, dbUser.passwordHash)) {
          return NextResponse.json(
            { error: 'Your current password is incorrect.' },
            { status: 401 }
          );
        }

        await db
          .update(users)
          .set({ passwordHash: hashPassword(newPassword) })
          .where(eq(users.id, dbUser.id));
      }
    }

    // Ensure account exists in fallback store or update its password
    const existingAccount = findAccountByIdOrContact(
      auth.session.userId,
      auth.session.contactValue
    );

    if (!existingAccount && auth.session.contactValue) {
      // Seed account first if the user came from an older session before password change
      registerAccountInStore({
        id: auth.session.userId,
        name: auth.session.name || 'Farmer',
        contactMethod: auth.session.contactValue.includes('@') ? 'email' : 'phone',
        contactValue: auth.session.contactValue,
        password: currentPassword,
        role: auth.session.role,
      });
    }

    const result = changeAccountPassword({
      userId: auth.session.userId,
      contactValue: auth.session.contactValue,
      currentPassword,
      newPassword,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const refreshedToken = signSessionToken({
      userId: auth.session.userId,
      role: auth.session.role,
      name: auth.session.name,
      contactValue: auth.session.contactValue,
    });

    const response = NextResponse.json({
      ok: true,
      message: 'Your password has been updated securely.',
    });

    return attachSessionCookie(response, refreshedToken, true);
  } catch (err) {
    console.error('[POST /api/auth/change-password] Error:', err);
    return NextResponse.json(
      { error: 'Unable to update your password right now. Please try again.' },
      { status: 500 }
    );
  }
}
