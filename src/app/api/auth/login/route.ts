import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { signSessionToken, verifyPassword, attachSessionCookie } from '@/lib/auth/session';
import {
  authenticateAccountInStore,
  checkAuthRateLimit,
  resetAuthRateLimit,
} from '@/lib/auth/accountStore';

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const contactValue = typeof body.contactValue === 'string' ? body.contactValue.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body.rememberMe);

    if (!contactValue) {
      return NextResponse.json(
        { error: 'Please enter your email or phone number.' },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json(
        { error: 'Please enter your password.' },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const rateKey = `login:${clientIp}:${contactValue.toLowerCase()}`;
    const rateCheck = checkAuthRateLimit(rateKey, 8, 15 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please wait ${rateCheck.retryAfterSec} seconds before trying again.`,
          retryAfterSec: rateCheck.retryAfterSec,
        },
        { status: 429 }
      );
    }

    const db = getDb();

    if (db) {
      const existingUsers = await db
        .select()
        .from(users)
        .where(eq(users.contactValue, contactValue))
        .limit(1);

      const user = existingUsers[0];
      if (!user || !user.passwordHash) {
        return NextResponse.json(
          { error: 'Incorrect email or password. Please try again.' },
          { status: 401 }
        );
      }

      const valid = verifyPassword(password, user.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { error: 'Incorrect email or password. Please try again.' },
          { status: 401 }
        );
      }

      resetAuthRateLimit(rateKey);

      const token = signSessionToken(
        {
          userId: user.id,
          role: user.role as 'farmer' | 'expert' | 'admin',
          name: user.name,
          contactValue: user.contactValue,
        },
        rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60
      );

      const response = NextResponse.json({
        user: {
          id: user.id,
          name: user.name,
          role: user.role,
          contactMethod: user.contactType,
          contactValue: user.contactValue,
          village: user.village,
          district: user.district,
          state: user.state,
          preferredLanguage: user.preferredLanguage,
        },
      });

      return attachSessionCookie(response, token, rememberMe);
    }

    // Validated server-side account store when PostgreSQL DATABASE_URL is not configured
    const authResult = authenticateAccountInStore(contactValue, password);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    resetAuthRateLimit(rateKey);

    const { account } = authResult;
    const token = signSessionToken(
      {
        userId: account.id,
        role: account.role,
        name: account.name,
        contactValue: account.contactValue,
      },
      rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60
    );

    const response = NextResponse.json({
      user: {
        id: account.id,
        name: account.name,
        role: account.role,
        contactMethod: account.contactMethod,
        contactValue: account.contactValue,
        village: account.village,
        district: account.district,
        state: account.state,
        preferredLanguage: account.preferredLanguage,
      },
    });

    return attachSessionCookie(response, token, rememberMe);
  } catch (err) {
    console.error('[POST /api/auth/login] Error:', err);
    return NextResponse.json(
      { error: 'Unable to sign in right now. Please try again.' },
      { status: 500 }
    );
  }
}
